import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import * as XLSX from 'xlsx';
import {
  Bell,
  Package,
  Users,
  Settings,
  Plus,
  Trash2,
  Download,
  MessageCircle,
  Phone,
  Check,
  Database,
  ShieldAlert,
  LogOut,
  X,
  Search,
  FileSpreadsheet,
  Upload,
  Pencil,
  Image as ImageIcon,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { ADMIN_OWNER_EMAIL, PART_CATEGORIES, VEHICLE_MAKES, VEHICLE_YEARS } from '../data/partsCatalog';
import type {
  AdminTeamMember,
  CustomerFootfall,
  Order,
  OrderStatus,
  Part,
  PartCategory,
  StoreConfig,
  VisualType,
} from '../types';

export interface ExcelSyncRow {
  existingPart?: Part;
  data: Omit<Part, 'id' | 'createdAt' | 'updatedAt'>;
}

interface AdminDashboardProps {
  user: User | null;
  isAdmin: boolean;
  parts: Part[];
  firestorePartsCount: number;
  orders: Order[];
  customers: CustomerFootfall[];
  adminTeam: AdminTeamMember[];
  storeConfig: StoreConfig;
  signingIn?: boolean;
  authError?: string | null;
  onSignIn: () => Promise<void>;
  onRedirectSignIn?: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSeedCatalog: () => Promise<void>;
  onUpdatePart: (
    part: Part,
    updates: Partial<Omit<Part, 'id' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onCreatePart: (part: Omit<Part, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onBulkSyncParts: (rows: ExcelSyncRow[]) => Promise<void>;
  onDeletePart: (partId: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onSaveStoreConfig: (config: Omit<StoreConfig, 'updatedAt'>) => Promise<void>;
  onAddAdminMember: (payload: {
    email: string;
    name: string;
    role: 'owner' | 'manager';
  }) => Promise<void>;
  onRemoveAdminMember: (emailId: string) => Promise<void>;
}

type AdminTab = 'notifications' | 'inventory' | 'customers' | 'settings';

interface RowDraft {
  partNumber: string;
  model: string;
  name: string;
  price: string;
  mrp: string;
  stockCount: string;
}

function normalizeHeader(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function matchCategory(raw: string | undefined): PartCategory {
  if (!raw) return 'Alternators';
  const cleaned = raw.trim().toLowerCase();
  const found = PART_CATEGORIES.find((c) => c.toLowerCase() === cleaned);
  if (found) return found;
  if (cleaned.includes('starter')) return 'Starter Motors';
  if (cleaned.includes('head')) return 'Headlamps';
  if (cleaned.includes('tail')) return 'Tail Lights';
  if (cleaned.includes('fog')) return 'Fog Lamps';
  if (cleaned.includes('horn') || cleaned.includes('relay') || cleaned.includes('fuse')) {
    return 'Horns & Relays';
  }
  if (cleaned.includes('sensor')) return 'Sensors';
  if (cleaned.includes('battery') || cleaned.includes('ignit')) return 'Battery & Ignition';
  return 'Alternators';
}

function defaultImageForCategory(cat: PartCategory): { imageUrl: string; visualType: VisualType } {
  const map: Partial<Record<PartCategory, string>> = {
    Alternators: '/src/assets/images/part_alternator_1796389951117.jpg',
    'Starter Motors': '/src/assets/images/part_starter_motor_1796389950844.jpg',
    Headlamps: '/src/assets/images/part_headlamp_led_1796389950834.jpg',
    'Tail Lights': '/src/assets/images/part_tail_lamp_1796389951610.jpg',
    'Horns & Relays': '/src/assets/images/part_horn_relay_kit_1796389952179.jpg',
  };
  const img = map[cat];
  if (img) return { imageUrl: img, visualType: 'photo' };
  if (cat === 'Fog Lamps') return { imageUrl: '', visualType: 'fog_lamp' };
  if (cat === 'Sensors') return { imageUrl: '', visualType: 'sensor_abs' };
  return { imageUrl: '', visualType: 'battery_terminal' };
}

function sanitizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 180000) return '';
  if (
    /^https?:\/\//i.test(trimmed) ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//')) ||
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

async function compressImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid PNG, JPG, or WebP image file.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unable to read the selected image file.'));
      el.src = objectUrl;
    });

    const maxEdge = 480;
    const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is unavailable in this browser.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const quality of [0.8, 0.65, 0.5, 0.38]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 28000) {
        return dataUrl;
      }
    }

    const fallback = canvas.toDataURL('image/jpeg', 0.35);
    if (fallback.length <= 160000) {
      return fallback;
    }
    throw new Error('Image is too large even after compression. Please use a smaller photo or URL.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AdminDashboard({
  user,
  isAdmin,
  parts,
  firestorePartsCount,
  orders,
  customers,
  adminTeam,
  storeConfig,
  signingIn = false,
  authError = null,
  onSignIn,
  onRedirectSignIn,
  onSignOut,
  onSeedCatalog,
  onUpdatePart,
  onCreatePart,
  onBulkSyncParts,
  onDeletePart,
  onUpdateOrderStatus,
  onSaveStoreConfig,
  onAddAdminMember,
  onRemoveAdminMember,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('notifications');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState<'All' | PartCategory>('All');
  const [editingDrafts, setEditingDrafts] = useState<Record<string, RowDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Add / Full Edit Part Modal State
  const [showPartModal, setShowPartModal] = useState(false);
  const [editingPartTarget, setEditingPartTarget] = useState<Part | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<PartCategory>('Alternators');
  const [formBrand, setFormBrand] = useState('Bosch');
  const [formModel, setFormModel] = useState('');
  const [formPartNumber, setFormPartNumber] = useState('');
  const [formPrice, setFormPrice] = useState('2500');
  const [formMrp, setFormMrp] = useState('3000');
  const [formStock, setFormStock] = useState('10');
  const [formVoltage, setFormVoltage] = useState('12V');
  const [formWarranty, setFormWarranty] = useState('12 Months OEM Warranty');
  const [formMake, setFormMake] = useState('Maruti Suzuki');
  const [formVehicleText, setFormVehicleText] = useState('Maruti Suzuki Swift (2018–2024)');
  const [formDescription, setFormDescription] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formImageError, setFormImageError] = useState('');
  const [uploadingPartImage, setUploadingPartImage] = useState(false);
  const partImageInputRef = useRef<HTMLInputElement | null>(null);
  const [formVisualType, setFormVisualType] = useState<VisualType>('photo');

  // Excel Upload Preview State
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const [excelFileName, setExcelFileName] = useState('');
  const [excelPreview, setExcelPreview] = useState<ExcelSyncRow[] | null>(null);
  const [excelSkippedCount, setExcelSkippedCount] = useState(0);
  const [excelError, setExcelError] = useState('');
  const [applyingExcel, setApplyingExcel] = useState(false);

  // Store Settings State
  const [cfgShopName, setCfgShopName] = useState(storeConfig.shopName);
  const [cfgPhone, setCfgPhone] = useState(storeConfig.ownerPhone);
  const [cfgWhatsapp, setCfgWhatsapp] = useState(storeConfig.ownerWhatsapp);
  const [cfgEmail, setCfgEmail] = useState(storeConfig.ownerEmail);
  const [cfgAddress, setCfgAddress] = useState(storeConfig.address);
  const [cfgSaved, setCfgSaved] = useState(false);

  // Admin Team State
  const [teamEmail, setTeamEmail] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamRole, setTeamRole] = useState<'owner' | 'manager'>('manager');
  const [teamError, setTeamError] = useState('');
  const [addingTeamMember, setAddingTeamMember] = useState(false);

  const filteredInventory = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    return parts.filter((part) => {
      if (inventoryCategoryFilter !== 'All' && part.category !== inventoryCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        part.name.toLowerCase().includes(q) ||
        part.partNumber.toLowerCase().includes(q) ||
        part.model.toLowerCase().includes(q) ||
        part.brand.toLowerCase().includes(q) ||
        part.category.toLowerCase().includes(q)
      );
    });
  }, [parts, inventorySearch, inventoryCategoryFilter]);

  if (!user) {
    return (
      <section className="py-12 min-h-[65vh]">
        <div className="max-w-lg mx-auto px-4">
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Admin Inventory &amp; Order Console
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sign in with the authorized owner Google account to manage real-time inventory,
              upload Excel stock sheets, update part prices, and track incoming WhatsApp/email
              orders.
            </p>
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="w-full py-3 px-5 bg-[#0b3b8c] hover:bg-[#082c6b] disabled:opacity-60 text-white text-sm font-semibold rounded-lg min-h-[44px] cursor-pointer transition-colors"
            >
              {signingIn ? 'Signing in with Google...' : 'Sign in with Google'}
            </button>

            {authError && (
              <div
                role="alert"
                className="text-left rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 space-y-2"
              >
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{authError}</p>
                </div>
                {onRedirectSignIn && typeof window !== 'undefined' && window.self === window.top && (
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={onRedirectSignIn}
                    className="w-full py-2.5 px-4 bg-white border border-red-300 hover:bg-red-100 text-red-900 font-semibold rounded-lg min-h-[40px] cursor-pointer transition-colors"
                  >
                    Try Redirect Sign-In (No Popup Needed)
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="py-12 min-h-[65vh]">
        <div className="max-w-lg mx-auto px-4">
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
            <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto" />
            <h1 className="font-display text-xl font-bold text-slate-900">
              Owner Authorization Required
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Signed in as <span className="font-mono font-semibold">{user.email}</span>. Only
              registered store owners and managers can access inventory editing and customer order
              records.
            </p>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-slate-200 text-sm font-medium text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Switch Account
            </button>
          </div>
        </div>
      </section>
    );
  }

  const newOrdersCount = orders.filter((o) => o.status === 'New').length;
  const filteredOrders =
    statusFilter === 'All' ? orders : orders.filter((o) => o.status === statusFilter);
  const lowStockCount = parts.filter((p) => p.stockCount <= 4).length;

  const openAddModal = () => {
    setEditingPartTarget(null);
    setFormName('');
    setFormCategory('Alternators');
    setFormBrand('Bosch');
    setFormModel('');
    setFormPartNumber('');
    setFormPrice('2500');
    setFormMrp('3000');
    setFormStock('10');
    setFormVoltage('12V');
    setFormWarranty('12 Months OEM Warranty');
    setFormMake('Maruti Suzuki');
    setFormVehicleText('Maruti Suzuki Swift (2018–2024)');
    setFormDescription('');
    setFormImageUrl('');
    setFormImageError('');
    setFormVisualType('photo');
    setShowPartModal(true);
  };

  const openEditModal = (part: Part) => {
    setEditingPartTarget(part);
    setFormName(part.name);
    setFormCategory(part.category);
    setFormBrand(part.brand);
    setFormModel(part.model);
    setFormPartNumber(part.partNumber);
    setFormPrice(String(part.price));
    setFormMrp(String(part.mrp));
    setFormStock(String(part.stockCount));
    setFormVoltage(part.voltage);
    setFormWarranty(part.warranty);
    setFormMake(part.eligibleMakes[0] || 'Maruti Suzuki');
    setFormVehicleText(part.eligibleVehicles.join(', '));
    setFormDescription(part.description);
    setFormImageUrl(part.imageUrl || '');
    setFormImageError('');
    setFormVisualType(part.visualType);
    setShowPartModal(true);
  };

  const handlePartImageFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormImageError('');
    setUploadingPartImage(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setFormImageUrl(compressed);
      setFormVisualType('photo');
    } catch (err) {
      setFormImageError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setUploadingPartImage(false);
      if (partImageInputRef.current) partImageInputRef.current.value = '';
    }
  };

  const handleSavePartRow = async (part: Part) => {
    const draft = editingDrafts[part.id];
    if (!draft) return;

    const cleanPartNo = draft.partNumber.trim().toUpperCase();
    const cleanModel = draft.model.trim();
    const cleanName = draft.name.trim();
    if (cleanPartNo.length < 3 || cleanModel.length < 2 || cleanName.length < 2) {
      return;
    }

    setSavingId(part.id);
    try {
      await onUpdatePart(part, {
        partNumber: cleanPartNo,
        catalogRef: `PAE-${cleanPartNo}`,
        model: cleanModel,
        name: cleanName,
        price: Math.max(0, Number(draft.price) || 0),
        mrp: Math.max(0, Number(draft.mrp) || 0),
        stockCount: Math.max(0, Math.floor(Number(draft.stockCount) || 0)),
      });
      setEditingDrafts((prev) => {
        const next = { ...prev };
        delete next[part.id];
        return next;
      });
    } finally {
      setSavingId(null);
    }
  };

  const handlePartModalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormImageError('');
    const trimmedUrl = formImageUrl.trim();
    const cleanCustomImage = sanitizeImageUrl(trimmedUrl);
    if (trimmedUrl && !cleanCustomImage) {
      setFormImageError(
        'Enter a valid https://, http://, or / image path, or upload a PNG/JPG/WebP photo.'
      );
      return;
    }

    const cleanPartNumber = formPartNumber.trim().toUpperCase();
    const defaultVis = defaultImageForCategory(formCategory);
    let imageUrl = '';
    let resolvedVisualType: VisualType = formVisualType;

    if (cleanCustomImage) {
      imageUrl = cleanCustomImage;
      resolvedVisualType = 'photo';
    } else if (formVisualType === 'photo') {
      imageUrl = defaultVis.imageUrl;
      resolvedVisualType = defaultVis.visualType;
    } else {
      imageUrl = '';
      resolvedVisualType = formVisualType;
    }

    const vehiclesList = formVehicleText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

    const payload: Omit<Part, 'id' | 'createdAt' | 'updatedAt'> = {
      name: formName.trim(),
      category: formCategory,
      brand: formBrand.trim(),
      model: formModel.trim(),
      partNumber: cleanPartNumber,
      catalogRef: `PAE-${cleanPartNumber}`,
      price: Math.max(0, Number(formPrice) || 0),
      mrp: Math.max(0, Number(formMrp) || 0),
      stockCount: Math.max(0, Math.floor(Number(formStock) || 0)),
      voltage: formVoltage.trim() || '12V',
      warranty: formWarranty.trim() || '12 Months OEM Warranty',
      description:
        formDescription.trim() ||
        `${formBrand.trim()} OEM specification electrical assembly (${cleanPartNumber}).`,
      imageUrl,
      visualType: resolvedVisualType,
      eligibleMakes: [formMake],
      eligibleYears: editingPartTarget?.eligibleYears?.length
        ? editingPartTarget.eligibleYears
        : VEHICLE_YEARS.slice(0, 8),
      eligibleVehicles:
        vehiclesList.length > 0 ? vehiclesList : [`${formMake} (2018–2025)`],
      avgRating: editingPartTarget?.avgRating ?? 5.0,
      reviewCount: editingPartTarget?.reviewCount ?? 0,
    };

    if (editingPartTarget) {
      await onUpdatePart(editingPartTarget, payload);
    } else {
      await onCreatePart(payload);
    }
    setShowPartModal(false);
  };

  const handleDownloadExcelTemplate = () => {
    const sheetRows = parts.map((p) => ({
      'Part Number': p.partNumber,
      'Part Name': p.name,
      'Model Number': p.model,
      Brand: p.brand,
      Category: p.category,
      Price: p.price,
      MRP: p.mrp,
      Stock: p.stockCount,
      Voltage: p.voltage,
      Warranty: p.warranty,
      'Image URL': p.imageUrl && p.imageUrl.length <= 32700 ? p.imageUrl : '',
      'Eligible Makes': p.eligibleMakes.join(', '),
      'Eligible Years': p.eligibleYears.join(', '),
      'Eligible Vehicles': p.eligibleVehicles.join(' | '),
      Description: p.description,
    }));

    const ws = XLSX.utils.json_to_sheet(sheetRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
    XLSX.writeFile(wb, 'parida-auto-electrical-inventory.xlsx');
  };

  const handleExcelFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setExcelError('');
    setExcelFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = wb.SheetNames[0];
      if (!firstSheetName) {
        setExcelError('The selected Excel file has no worksheets.');
        return;
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        wb.Sheets[firstSheetName],
        { defval: '' }
      );

      if (rawRows.length === 0) {
        setExcelError('The Excel worksheet is empty.');
        return;
      }

      const byPartNumber = new Map<string, Part>();
      for (const p of parts) {
        byPartNumber.set(p.partNumber.trim().toUpperCase(), p);
      }

      const parsedRows: ExcelSyncRow[] = [];
      let skipped = 0;

      for (const rawRow of rawRows) {
        const norm: Record<string, string> = {};
        for (const [k, v] of Object.entries(rawRow)) {
          norm[normalizeHeader(k)] = String(v ?? '').trim();
        }

        const rawPartNumber =
          norm.partnumber || norm.partno || norm.oempartnumber || norm.sku || '';
        const partNumber = rawPartNumber.toUpperCase();
        const existingPart = byPartNumber.get(partNumber);

        const name = norm.partname || norm.name || norm.material || norm.itemname || existingPart?.name || '';
        if (partNumber.length < 3 || name.length < 2) {
          skipped += 1;
          continue;
        }

        const category = norm.category
          ? matchCategory(norm.category)
          : existingPart?.category || 'Alternators';
        const brand = norm.brand || norm.make || existingPart?.brand || 'Bosch';
        const model = norm.modelnumber || norm.model || norm.modelno || existingPart?.model || partNumber;

        const parsedPrice = Number((norm.price || norm.sellingprice || norm.rate || '').replace(/[^0-9.]/g, ''));
        const price = Number.isFinite(parsedPrice) && parsedPrice > 0
          ? parsedPrice
          : existingPart?.price ?? 0;

        const parsedMrp = Number((norm.mrp || '').replace(/[^0-9.]/g, ''));
        const mrp = Number.isFinite(parsedMrp) && parsedMrp > 0
          ? parsedMrp
          : existingPart?.mrp ?? price;

        const rawStockStr = norm.stock || norm.stockcount || norm.qty || norm.quantity || '';
        const parsedStock = rawStockStr !== '' ? Number(rawStockStr.replace(/[^0-9.-]/g, '')) : NaN;
        const stockCount =
          Number.isFinite(parsedStock) && parsedStock >= 0
            ? Math.floor(parsedStock)
            : existingPart?.stockCount ?? 0;

        const voltage = norm.voltage || existingPart?.voltage || '12V';
        const warranty = norm.warranty || existingPart?.warranty || '12 Months OEM Warranty';
        const description =
          norm.description ||
          existingPart?.description ||
          `${brand} OEM specification ${name} (${partNumber}).`;

        const makesRaw = norm.eligiblemakes || norm.vehiclemakes || '';
        const eligibleMakes = makesRaw
          ? makesRaw.split(/[,|]/).map((s) => s.trim()).filter(Boolean).slice(0, 10)
          : existingPart?.eligibleMakes || ['Universal / Multi-Make'];

        const yearsRaw = norm.eligibleyears || norm.years || '';
        const parsedYears = yearsRaw
          ? yearsRaw
              .split(/[,|\s]+/)
              .map((y) => Number(y))
              .filter((y) => Number.isFinite(y) && y >= 1990 && y <= 2035)
              .slice(0, 25)
          : [];
        const eligibleYears =
          parsedYears.length > 0
            ? parsedYears
            : existingPart?.eligibleYears || VEHICLE_YEARS.slice(0, 8);

        const vehiclesRaw = norm.eligiblevehicles || norm.vehicles || '';
        const eligibleVehicles = vehiclesRaw
          ? vehiclesRaw.split(/[|;]/).map((s) => s.trim()).filter(Boolean).slice(0, 12)
          : existingPart?.eligibleVehicles || [`${eligibleMakes[0]} (${eligibleYears[0]})`];

        const rawImageUrl =
          norm.imageurl ||
          norm.image ||
          norm.photourl ||
          norm.photo ||
          norm.picture ||
          norm.imgurl ||
          norm.img ||
          norm.partimage ||
          norm.imagepath ||
          '';
        const cleanExcelImageUrl = sanitizeImageUrl(rawImageUrl);

        const vis = cleanExcelImageUrl
          ? { imageUrl: cleanExcelImageUrl, visualType: 'photo' as VisualType }
          : existingPart
          ? { imageUrl: existingPart.imageUrl, visualType: existingPart.visualType }
          : defaultImageForCategory(category);

        parsedRows.push({
          existingPart,
          data: {
            name: name.slice(0, 120),
            category,
            brand: brand.slice(0, 60),
            model: model.slice(0, 80),
            partNumber: partNumber.slice(0, 40),
            catalogRef: `PAE-${partNumber.slice(0, 40)}`,
            price: Math.min(500000, Math.max(0, price)),
            mrp: Math.min(500000, Math.max(0, mrp)),
            stockCount: Math.min(10000, Math.max(0, stockCount)),
            voltage: voltage.slice(0, 24),
            warranty: warranty.slice(0, 40),
            description: description.slice(0, 600),
            imageUrl: vis.imageUrl,
            visualType: vis.visualType,
            eligibleMakes,
            eligibleYears,
            eligibleVehicles,
            avgRating: existingPart?.avgRating ?? 4.8,
            reviewCount: existingPart?.reviewCount ?? 0,
          },
        });
      }

      if (parsedRows.length === 0) {
        setExcelError(
          'No valid rows found. Ensure your sheet has "Part Number" and "Part Name" columns.'
        );
        setExcelPreview(null);
      } else {
        setExcelPreview(parsedRows);
        setExcelSkippedCount(skipped);
      }
    } catch (err) {
      setExcelError(err instanceof Error ? err.message : 'Unable to parse Excel file.');
      setExcelPreview(null);
    } finally {
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  };

  const handleApplyExcelSync = async () => {
    if (!excelPreview || excelPreview.length === 0) return;
    setApplyingExcel(true);
    try {
      await onBulkSyncParts(excelPreview);
      setExcelPreview(null);
      setExcelFileName('');
    } finally {
      setApplyingExcel(false);
    }
  };

  const handleExportCustomersCsv = () => {
    const header = 'Name,Mobile,Workshop,MarketingOptIn,LastOrder,TotalOrders\n';
    const rows = customers
      .map(
        (c) =>
          `"${c.name.replace(/"/g, '""')}","${c.phone}","${c.workshopName.replace(/"/g, '""')}",${
            c.marketingOptIn
          },"${c.lastOrderNumber}",${c.totalOrders}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'parida-auto-customer-footfall.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setCfgSaved(false);
    await onSaveStoreConfig({
      shopName: cfgShopName.trim(),
      ownerPhone: cfgPhone.trim(),
      ownerWhatsapp: cfgWhatsapp.replace(/[^0-9]/g, ''),
      ownerEmail: cfgEmail.trim(),
      address: cfgAddress.trim(),
    });
    setCfgSaved(true);
  };

  const handleAddTeamSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTeamError('');
    setAddingTeamMember(true);
    try {
      await onAddAdminMember({
        email: teamEmail,
        name: teamName,
        role: teamRole,
      });
      setTeamEmail('');
      setTeamName('');
      setTeamRole('manager');
    } catch (err) {
      setTeamError(err instanceof Error ? err.message : 'Unable to add team email.');
    } finally {
      setAddingTeamMember(false);
    }
  };

  const excelUpdateCount = excelPreview?.filter((r) => Boolean(r.existingPart)).length || 0;
  const excelCreateCount = excelPreview?.filter((r) => !r.existingPart).length || 0;

  return (
    <section className="py-8 min-h-[70vh]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6">
        {/* Top Admin Header */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">
              Admin Console · Signed in as {user.email}
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Inventory, Pricing &amp; Order Notifications
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {firestorePartsCount === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await onSeedCatalog();
                  } finally {
                    setSeeding(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg min-h-[40px] cursor-pointer"
              >
                <Database className="w-4 h-4" />
                {seeding ? 'Syncing Starter Catalog...' : 'Sync Starter Catalog to Live DB'}
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-lg min-h-[40px] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <span className="text-xs text-slate-500 block">New Incoming Orders</span>
            <span className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1 block">
              {newOrdersCount}
            </span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <span className="text-xs text-slate-500 block">Total Catalog SKUs</span>
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1 block">
              {parts.length}
            </span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <span className="text-xs text-slate-500 block">Low / Out of Stock SKUs</span>
            <span className="font-mono text-2xl font-bold text-red-700 tabular-nums mt-1 block">
              {lowStockCount}
            </span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <span className="text-xs text-slate-500 block">Customer Footfall Mobiles</span>
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1 block">
              {customers.length}
            </span>
          </div>
        </div>

        {/* Segmented Admin Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'notifications'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bell className="w-4 h-4 text-amber-600" />
            Order Notifications ({newOrdersCount} New)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'inventory'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Package className="w-4 h-4" />
            Inventory, Search &amp; Excel Sync
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('customers')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'customers'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4" />
            Customer Footfall ({customers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Settings className="w-4 h-4" />
            Settings &amp; Admin Team
          </button>
        </div>

        {/* TAB 1: INCOMING ORDER NOTIFICATIONS */}
        {activeTab === 'notifications' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['All', 'New', 'Confirmed', 'Dispatched', 'Completed', 'Cancelled'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === st
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                No incoming orders in this status queue yet.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((ord) => {
                  const replyWa = `https://wa.me/${ord.customerPhone}?text=${encodeURIComponent(
                    `Hello ${ord.customerName}, your Parida Auto Electrical order ${ord.orderNumber} (Total INR ${ord.totalAmount.toLocaleString(
                      'en-IN'
                    )}) is now ${ord.status}.`
                  )}`;

                  return (
                    <article
                      key={ord.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-3">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-bold text-slate-900 text-sm tabular-nums">
                              {ord.orderNumber}
                            </span>
                            <span>·</span>
                            <span className="font-semibold text-amber-700">{ord.status}</span>
                            <span>·</span>
                            <span>{ord.fulfillmentType}</span>
                          </div>
                          <p className="text-sm font-semibold text-slate-900 mt-1">
                            {ord.customerName}
                            {ord.workshopName ? ` (${ord.workshopName})` : ''}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">{ord.deliveryAddress}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={`tel:+${ord.customerPhone}`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono font-semibold border border-slate-200 rounded-lg text-slate-800 hover:bg-slate-50"
                          >
                            <Phone className="w-3.5 h-3.5 text-amber-600" />
                            +{ord.customerPhone}
                          </a>
                          <a
                            href={replyWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp Customer
                          </a>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {ord.items.map((it, idx) => (
                          <div
                            key={`${ord.id}-it-${idx}`}
                            className="flex items-center justify-between text-xs sm:text-sm"
                          >
                            <span>
                              <span className="font-mono font-semibold text-slate-700">
                                {it.partNumber}
                              </span>{' '}
                              · {it.name} × {it.qty}
                            </span>
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              ₹{(it.price * it.qty).toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                          Total: ₹{ord.totalAmount.toLocaleString('en-IN')}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {(['Confirmed', 'Dispatched', 'Completed', 'Cancelled'] as OrderStatus[]).map(
                            (nextStatus) => (
                              <button
                                key={nextStatus}
                                type="button"
                                disabled={ord.status === nextStatus}
                                onClick={() => onUpdateOrderStatus(ord.id, nextStatus)}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer disabled:opacity-40 ${
                                  ord.status === nextStatus
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                Mark {nextStatus}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REAL-TIME INVENTORY, EXCEL SHEET IMPORT & SEARCH EDIT */}
        {activeTab === 'inventory' && (
          <div className="space-y-4">
            {/* Excel Bulk Import & Search Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Manage Parts, Prices &amp; Excel Stock Sheets
                  </h2>
                  <p className="text-xs text-slate-500">
                    Search any part below to edit Part Number, Name, Model, Price, MRP, or Stock,
                    or upload an Excel (.xlsx / .csv) sheet to bulk-update materials.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadExcelTemplate}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-200 text-slate-800 hover:bg-slate-50 rounded-lg min-h-[40px] cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                    Export Excel Sheet
                  </button>

                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleExcelFileSelected}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => excelInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg min-h-[40px] cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Upload Excel Sheet
                  </button>

                  <button
                    type="button"
                    onClick={openAddModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-amber-600 text-white rounded-lg min-h-[40px] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Part
                  </button>
                </div>
              </div>

              {/* Excel Preview Panel */}
              {excelError && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {excelError}
                </div>
              )}

              {excelPreview && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Excel Ready: {excelFileName}
                      </p>
                      <p className="text-xs text-slate-600 tabular-nums">
                        {excelUpdateCount} existing materials will be updated · {excelCreateCount}{' '}
                        new parts will be added
                        {excelSkippedCount > 0 ? ` · ${excelSkippedCount} incomplete rows skipped` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setExcelPreview(null);
                          setExcelFileName('');
                        }}
                        className="px-3 py-2 text-xs font-medium border border-slate-200 bg-white rounded-lg text-slate-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={applyingExcel}
                        onClick={handleApplyExcelSync}
                        className="px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 disabled:bg-slate-300 text-white rounded-lg cursor-pointer"
                      >
                        {applyingExcel
                          ? 'Updating Live Inventory...'
                          : `Apply ${excelPreview.length} Excel Rows to Inventory`}
                      </button>
                    </div>
                  </div>

                  <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg bg-white">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <th className="py-2 px-3">Action</th>
                          <th className="py-2 px-3">Image</th>
                          <th className="py-2 px-3">Part #</th>
                          <th className="py-2 px-3">Name</th>
                          <th className="py-2 px-3 text-right">Price</th>
                          <th className="py-2 px-3 text-right">MRP</th>
                          <th className="py-2 px-3 text-right">Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {excelPreview.slice(0, 25).map((row, idx) => (
                          <tr key={`${row.data.partNumber}-${idx}`}>
                            <td className="py-1.5 px-3 font-semibold">
                              {row.existingPart ? (
                                <span className="text-blue-700">Update</span>
                              ) : (
                                <span className="text-emerald-700">New</span>
                              )}
                            </td>
                            <td className="py-1.5 px-3">
                              {row.data.imageUrl ? (
                                <img
                                  src={row.data.imageUrl}
                                  alt={row.data.name}
                                  referrerPolicy="no-referrer"
                                  className="w-8 h-8 rounded object-cover border border-slate-200 bg-white"
                                />
                              ) : (
                                <span className="text-[11px] text-slate-400">Schematic</span>
                              )}
                            </td>
                            <td className="py-1.5 px-3 font-mono">{row.data.partNumber}</td>
                            <td className="py-1.5 px-3 truncate max-w-[220px]">{row.data.name}</td>
                            <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                              ₹{row.data.price.toLocaleString('en-IN')}
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                              ₹{row.data.mrp.toLocaleString('en-IN')}
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                              {row.data.stockCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Admin Search Bar & Category Filter */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-100">
                <div className="sm:col-span-8 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={inventorySearch}
                    onChange={(e) => setInventorySearch(e.target.value)}
                    placeholder="Search parts by name, part number, model number, or brand..."
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[42px]"
                  />
                </div>
                <div className="sm:col-span-4">
                  <select
                    value={inventoryCategoryFilter}
                    onChange={(e) =>
                      setInventoryCategoryFilter(e.target.value as 'All' | PartCategory)
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[42px]"
                  >
                    <option value="All">All Categories ({parts.length})</option>
                    {PART_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Editable Inventory Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-3 px-3 font-semibold">Part Number</th>
                      <th className="py-3 px-3 font-semibold">Model Number</th>
                      <th className="py-3 px-3 font-semibold">Part Name &amp; Brand</th>
                      <th className="py-3 px-3 font-semibold text-right">Price (₹)</th>
                      <th className="py-3 px-3 font-semibold text-right">MRP (₹)</th>
                      <th className="py-3 px-3 font-semibold text-right">Stock</th>
                      <th className="py-3 px-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInventory.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                          No parts match &ldquo;{inventorySearch}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredInventory.map((part) => {
                        const draft = editingDrafts[part.id] || {
                          partNumber: part.partNumber,
                          model: part.model,
                          name: part.name,
                          price: String(part.price),
                          mrp: String(part.mrp),
                          stockCount: String(part.stockCount),
                        };
                        const isDirty = Boolean(editingDrafts[part.id]);

                        return (
                          <tr key={part.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 align-middle">
                              <input
                                type="text"
                                aria-label={`Part number for ${part.name}`}
                                value={draft.partNumber}
                                onChange={(e) =>
                                  setEditingDrafts((prev) => ({
                                    ...prev,
                                    [part.id]: { ...draft, partNumber: e.target.value },
                                  }))
                                }
                                className="w-32 px-2 py-1.5 font-mono text-xs font-semibold border border-slate-200 rounded-md tabular-nums"
                              />
                            </td>
                            <td className="py-2.5 px-3 align-middle">
                              <input
                                type="text"
                                aria-label={`Model number for ${part.name}`}
                                value={draft.model}
                                onChange={(e) =>
                                  setEditingDrafts((prev) => ({
                                    ...prev,
                                    [part.id]: { ...draft, model: e.target.value },
                                  }))
                                }
                                className="w-32 px-2 py-1.5 font-mono text-xs border border-slate-200 rounded-md"
                              />
                            </td>
                            <td className="py-2.5 px-3 align-middle">
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  disabled={firestorePartsCount === 0}
                                  onClick={() => openEditModal(part)}
                                  title="Click to update image or full specifications"
                                  className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center hover:border-amber-500 cursor-pointer disabled:opacity-50"
                                >
                                  {part.imageUrl ? (
                                    <img
                                      src={part.imageUrl}
                                      alt={part.name}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <ImageIcon className="w-4 h-4 text-slate-400" />
                                  )}
                                </button>
                                <div className="min-w-0 flex-1">
                                  <input
                                    type="text"
                                    aria-label={`Part name for ${part.partNumber}`}
                                    value={draft.name}
                                    onChange={(e) =>
                                      setEditingDrafts((prev) => ({
                                        ...prev,
                                        [part.id]: { ...draft, name: e.target.value },
                                      }))
                                    }
                                    className="w-full min-w-[180px] px-2 py-1.5 text-xs font-medium text-slate-900 border border-slate-200 rounded-md"
                                  />
                                  <span className="text-[11px] text-slate-500 block mt-0.5 px-0.5">
                                    {part.brand} · {part.category}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 align-middle text-right">
                              <input
                                type="number"
                                min={0}
                                aria-label={`Price for ${part.name}`}
                                value={draft.price}
                                onChange={(e) =>
                                  setEditingDrafts((prev) => ({
                                    ...prev,
                                    [part.id]: { ...draft, price: e.target.value },
                                  }))
                                }
                                className="w-22 px-2 py-1.5 text-right font-mono text-xs border border-slate-200 rounded-md tabular-nums"
                              />
                            </td>
                            <td className="py-2.5 px-3 align-middle text-right">
                              <input
                                type="number"
                                min={0}
                                aria-label={`MRP for ${part.name}`}
                                value={draft.mrp}
                                onChange={(e) =>
                                  setEditingDrafts((prev) => ({
                                    ...prev,
                                    [part.id]: { ...draft, mrp: e.target.value },
                                  }))
                                }
                                className="w-22 px-2 py-1.5 text-right font-mono text-xs border border-slate-200 rounded-md tabular-nums"
                              />
                            </td>
                            <td className="py-2.5 px-3 align-middle text-right">
                              <input
                                type="number"
                                min={0}
                                aria-label={`Stock for ${part.name}`}
                                value={draft.stockCount}
                                onChange={(e) =>
                                  setEditingDrafts((prev) => ({
                                    ...prev,
                                    [part.id]: { ...draft, stockCount: e.target.value },
                                  }))
                                }
                                className="w-18 px-2 py-1.5 text-right font-mono text-xs border border-slate-200 rounded-md tabular-nums"
                              />
                            </td>
                            <td className="py-2.5 px-3 align-middle text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={!isDirty || savingId === part.id || firestorePartsCount === 0}
                                  onClick={() => handleSavePartRow(part)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-md cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Save
                                </button>
                                <button
                                  type="button"
                                  disabled={firestorePartsCount === 0}
                                  title="Edit full specifications"
                                  aria-label={`Edit full specifications for ${part.name}`}
                                  onClick={() => openEditModal(part)}
                                  className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md disabled:opacity-40 cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={firestorePartsCount === 0}
                                  aria-label={`Delete ${part.name}`}
                                  onClick={() => onDeletePart(part.id)}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-md disabled:opacity-40 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CUSTOMER FOOTFALL & MARKETING */}
        {activeTab === 'customers' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Customer Footfall &amp; Mobile Marketing Directory
                </h2>
                <p className="text-xs text-slate-500">
                  Captured at checkout for personalized workshop offers and order tracking.
                </p>
              </div>
              <button
                type="button"
                disabled={customers.length === 0}
                onClick={handleExportCustomersCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-slate-200 text-slate-800 hover:bg-slate-50 rounded-lg disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download CSV
              </button>
            </div>

            {customers.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Customer mobile numbers appear here automatically as orders are placed.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-3 px-4 font-semibold">Customer / Workshop</th>
                      <th className="py-3 px-4 font-semibold">Mobile Number</th>
                      <th className="py-3 px-4 font-semibold">Last Order</th>
                      <th className="py-3 px-4 font-semibold text-right">Orders</th>
                      <th className="py-3 px-4 font-semibold">Marketing</th>
                      <th className="py-3 px-4 font-semibold text-right">Follow-Up</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {customers.map((cust) => (
                      <tr key={cust.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <span className="font-medium text-slate-900 block">{cust.name}</span>
                          <span className="text-xs text-slate-500">
                            {cust.workshopName || 'Individual Owner'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          +{cust.phone}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                          {cust.lastOrderNumber}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs font-bold text-slate-900 text-right tabular-nums">
                          {cust.totalOrders}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {cust.marketingOptIn ? (
                            <span className="text-emerald-700 font-medium">Opted In</span>
                          ) : (
                            <span className="text-slate-400">Order Only</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <a
                            href={`https://wa.me/${cust.phone}?text=${encodeURIComponent(
                              `Hello ${cust.name} from Parida Auto Electrical — genuine Bosch, Lumax & Uno Minda electrical spares are restocked this week. Reply with your vehicle model for instant dispatch!`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 border border-emerald-200 rounded-lg"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Message
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: OWNER WHATSAPP, EMAIL SETTINGS & ADMIN TEAM */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveSettings}
              className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Owner WhatsApp, Email &amp; Footer Details
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Controls where checkout order alerts are routed and what appears in the site footer.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Name</label>
                  <input
                    type="text"
                    required
                    value={cfgShopName}
                    onChange={(e) => setCfgShopName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Display Counter Phone
                  </label>
                  <input
                    type="text"
                    required
                    value={cfgPhone}
                    onChange={(e) => setCfgPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Owner WhatsApp (Digits with Country Code)
                  </label>
                  <input
                    type="text"
                    required
                    value={cfgWhatsapp}
                    onChange={(e) => setCfgWhatsapp(e.target.value)}
                    placeholder="919861045210"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Owner Notification Email
                  </label>
                  <input
                    type="email"
                    required
                    value={cfgEmail}
                    onChange={(e) => setCfgEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Workshop Address
                </label>
                <textarea
                  rows={2}
                  required
                  value={cfgAddress}
                  onChange={(e) => setCfgAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              {cfgSaved && (
                <p className="text-xs font-semibold text-emerald-700">
                  Store contact configuration saved to Firestore.
                </p>
              )}

              <button
                type="submit"
                className="px-5 py-2.5 bg-slate-900 hover:bg-amber-600 text-white text-sm font-semibold rounded-lg min-h-[44px] cursor-pointer"
              >
                Save Notification Channels
              </button>
            </form>

            {/* Admin Team Access Panel */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Admin Team Access (Google Accounts)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Authorize additional Gmail or Google Workspace accounts to sign into this Admin
                  Console, manage inventory, upload Excel sheets, and view orders.
                </p>
              </div>

              <form onSubmit={handleAddTeamSubmit} className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Google / Gmail Address
                    </label>
                    <input
                      type="email"
                      required
                      value={teamEmail}
                      onChange={(e) => {
                        setTeamError('');
                        setTeamEmail(e.target.value);
                      }}
                      placeholder="e.g. partner.parida@gmail.com"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Staff / Co-Owner Name
                    </label>
                    <input
                      type="text"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="e.g. Rajesh Parida"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                    <select
                      value={teamRole}
                      onChange={(e) => setTeamRole(e.target.value as 'owner' | 'manager')}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="manager">Inventory Manager</option>
                      <option value="owner">Co-Owner</option>
                    </select>
                  </div>
                </div>

                {teamError && (
                  <p className="text-xs font-medium text-red-600">{teamError}</p>
                )}

                <button
                  type="submit"
                  disabled={addingTeamMember}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-amber-600 disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold rounded-lg min-h-[44px] cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  {addingTeamMember ? 'Authorizing...' : 'Add Admin Email'}
                </button>
              </form>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-600">
                  Authorized Admin Accounts ({1 + adminTeam.length})
                </h3>

                {/* Primary Owner Row (Protected) */}
                <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        Primary Store Owner
                      </span>
                    </div>
                    <span className="font-mono text-xs text-slate-600 block truncate mt-0.5">
                      {ADMIN_OWNER_EMAIL}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
                    Protected
                  </span>
                </div>

                {adminTeam.map((member) => {
                  const isCurrentUser =
                    (user?.email || '').trim().toLowerCase() === member.email.toLowerCase();
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {member.name || 'Team Member'}
                          </span>
                          <span className="text-[11px] font-medium text-amber-700 capitalize">
                            {member.role === 'owner' ? 'Co-Owner' : 'Manager'}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-slate-600 block truncate mt-0.5">
                          {member.email}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={isCurrentUser}
                        title={
                          isCurrentUser
                            ? 'Signed-in account cannot remove itself'
                            : `Remove ${member.email}`
                        }
                        onClick={() => onRemoveAdminMember(member.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200 rounded-lg disabled:opacity-40 cursor-pointer shrink-0"
                      >
                        {isCurrentUser ? 'You' : 'Remove'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Electrical Part Modal */}
      {showPartModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-xl rounded-xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {editingPartTarget ? `Edit ${editingPartTarget.partNumber}` : 'Add New Electrical Part'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPartModal(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePartModalSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Part Name
                  </label>
                  <input
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. 12V Wiper Motor Assembly"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as PartCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    {PART_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
                  <input
                    required
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Model Number
                  </label>
                  <input
                    required
                    value={formModel}
                    onChange={(e) => setFormModel(e.target.value)}
                    placeholder="e.g. BOS-WM-12V"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    OEM Part Number
                  </label>
                  <input
                    required
                    value={formPartNumber}
                    onChange={(e) => setFormPartNumber(e.target.value)}
                    placeholder="e.g. 38100M68K00"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Visual Type
                  </label>
                  <select
                    value={formVisualType}
                    onChange={(e) => setFormVisualType(e.target.value as VisualType)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="photo">Category Studio Photo</option>
                    <option value="fog_lamp">Fog Lamp Schematic</option>
                    <option value="sensor_abs">ABS Sensor Schematic</option>
                    <option value="sensor_o2">Oxygen Sensor Schematic</option>
                    <option value="ignition_coil">Ignition Coil Schematic</option>
                    <option value="battery_terminal">Battery Sensor Schematic</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Selling Price (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formMrp}
                    onChange={(e) => setFormMrp(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Stock Count
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Primary Vehicle Make
                  </label>
                  <select
                    value={formMake}
                    onChange={(e) => setFormMake(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    {VEHICLE_MAKES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Voltage / Spec
                  </label>
                  <input
                    value={formVoltage}
                    onChange={(e) => setFormVoltage(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Warranty
                  </label>
                  <input
                    value={formWarranty}
                    onChange={(e) => setFormWarranty(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              {/* Part Image Upload & URL */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Part Image (Upload Photo or Paste Image URL)
                  </label>
                  {formImageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormImageUrl('');
                        setFormImageError('');
                      }}
                      className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                    >
                      Remove Image
                    </button>
                  )}
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-20 h-20 rounded-lg border border-slate-200 bg-white overflow-hidden shrink-0 flex items-center justify-center">
                    {formImageUrl && sanitizeImageUrl(formImageUrl) ? (
                      <img
                        src={formImageUrl}
                        alt="Part preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-slate-300" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={partImageInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handlePartImageFileSelected}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingPartImage}
                        onClick={() => partImageInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-amber-600 text-white rounded-lg cursor-pointer disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingPartImage ? 'Processing...' : 'Upload Photo'}
                      </button>
                      <span className="text-[11px] text-slate-500">
                        PNG, JPG or WebP (auto-compressed)
                      </span>
                    </div>

                    <input
                      type="text"
                      value={formImageUrl.startsWith('data:image/') ? '' : formImageUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormImageError('');
                        setFormImageUrl(val);
                        if (val.trim()) setFormVisualType('photo');
                      }}
                      placeholder={
                        formImageUrl.startsWith('data:image/')
                          ? 'Uploaded photo attached (or paste an https:// URL to replace)'
                          : 'Or paste image URL (https://... or /assets/...)'
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                {formImageError && (
                  <p className="text-xs font-medium text-red-600">{formImageError}</p>
                )}
                <p className="text-[11px] text-slate-500">
                  Leave empty to automatically use the default category photo or schematic above.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Eligible Vehicle Models &amp; Years (comma separated)
                </label>
                <input
                  required
                  value={formVehicleText}
                  onChange={(e) => setFormVehicleText(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Technical Description
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Connector pins, thermal rating, mounting pitch..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPartModal(false)}
                  className="px-4 py-2 text-sm border border-slate-200 rounded-lg text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg cursor-pointer"
                >
                  {editingPartTarget ? 'Save Part Changes' : 'Publish to Live Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
