import nodemailer from 'nodemailer';

interface OrderItemPayload {
  partId: string;
  partNumber: string;
  name: string;
  price: number;
  qty: number;
}

interface NotifyOrderPayload {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  workshopName?: string;
  deliveryAddress: string;
  fulfillmentType: 'Delivery' | 'Store Pickup';
  marketingOptIn: boolean;
  notes?: string;
  items: OrderItemPayload[];
  totalAmount: number;
  ownerWhatsapp?: string;
  ownerEmail?: string;
}

function sanitizePhoneDigits(raw: string): string {
  return raw.replace(/[^0-9]/g, '').slice(0, 15);
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' || host === '127.0.0.1' || host === '::1' ||
      host === '169.254.169.254' || host.startsWith('10.') || host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)
    ) return false;
    return true;
  } catch {
    return false;
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const body = req.body as Partial<NotifyOrderPayload>;

    if (
      !body || typeof body.orderNumber !== 'string' || !/^PAE-[0-9]{4}-[0-9]{4,6}$/.test(body.orderNumber) ||
      typeof body.customerName !== 'string' || body.customerName.trim().length < 2 || body.customerName.length > 100 ||
      typeof body.customerPhone !== 'string' || !/^[0-9]{10,15}$/.test(body.customerPhone) ||
      typeof body.deliveryAddress !== 'string' || body.deliveryAddress.trim().length < 3 || body.deliveryAddress.length > 300 ||
      !Array.isArray(body.items) || body.items.length === 0 || body.items.length > 25 ||
      typeof body.totalAmount !== 'number' || body.totalAmount < 0
    ) {
      return res.status(400).json({ error: 'Invalid order notification payload.' });
    }

    const validItems = body.items.every((item) =>
      item && typeof item.partId === 'string' && typeof item.partNumber === 'string' &&
      typeof item.name === 'string' && typeof item.price === 'number' &&
      typeof item.qty === 'number' && item.qty > 0
    );

    if (!validItems) {
      return res.status(400).json({ error: 'Invalid line items in order payload.' });
    }

    const ownerWhatsapp = sanitizePhoneDigits(
      process.env.OWNER_WHATSAPP || body.ownerWhatsapp || '919861045210'
    );
    const ownerEmail = (
      process.env.OWNER_EMAIL || body.ownerEmail || 'orders@paridaautoelectrical.in'
    ).trim();

    const itemLines = body.items
      .map((item, index) =>
        `${index + 1}. ${item.name} (Part #: ${item.partNumber}) x ${item.qty} = INR ${(
          item.price * item.qty
        ).toLocaleString('en-IN')}`
      )
      .join('\n');

    const messageText = [
      '*NEW ORDER — PARIDA AUTO ELECTRICAL*',
      `Order No: ${body.orderNumber}`,
      `Customer: ${body.customerName.trim()}`,
      `Mobile: +${body.customerPhone}`,
      body.workshopName ? `Workshop: ${body.workshopName.trim()}` : null,
      `Fulfillment: ${body.fulfillmentType === 'Store Pickup' ? 'Store Pickup' : 'Delivery'}`,
      `Address: ${body.deliveryAddress.trim()}`,
      `Marketing Opt-In: ${body.marketingOptIn ? 'Yes' : 'No'}`,
      body.notes ? `Notes: ${body.notes.trim()}` : null,
      '', '*Parts Requested:*', itemLines, '',
      `*Estimated Total: INR ${body.totalAmount.toLocaleString('en-IN')}*`,
    ].filter(Boolean).join('\n');

    const whatsappUrl = `https://wa.me/${ownerWhatsapp}?text=${encodeURIComponent(messageText)}`;
    const emailSubject = `New Order ${body.orderNumber} — ${body.customerName.trim()} (${body.customerPhone})`;
    const mailtoUrl = `mailto:${encodeURIComponent(ownerEmail)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(messageText.replace(/\*/g, ''))}`;

    let emailDispatched = false;
    let whatsappWebhookDispatched = false;

    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: Number(process.env.SMTP_PORT || 587) === 465,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });

        await transporter.sendMail({
          from: `"Parida Auto Electrical Orders" <${process.env.SMTP_USER}>`,
          to: ownerEmail,
          subject: emailSubject,
          text: messageText.replace(/\*/g, ''),
        });
        emailDispatched = true;
      } catch (smtpError) {
        console.error('SMTP email dispatch error:', smtpError);
      }
    }

    const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL;
    if (webhookUrl && isSafeExternalHttpsUrl(webhookUrl)) {
      try {
        const webhookResp = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: ownerWhatsapp,
            orderNumber: body.orderNumber,
            message: messageText,
            customerPhone: body.customerPhone,
            totalAmount: body.totalAmount,
          }),
        });
        whatsappWebhookDispatched = webhookResp.ok;
      } catch (webhookError) {
        console.error('WhatsApp webhook dispatch error:', webhookError);
      }
    }

    return res.status(200).json({
      ok: true,
      emailDispatched,
      whatsappWebhookDispatched,
      whatsappUrl,
      mailtoUrl,
    });
  } catch (error) {
    console.error('Failed to process order notification:', error);
    return res.status(500).json({ error: 'Failed to prepare owner notification.' });
  }
}
