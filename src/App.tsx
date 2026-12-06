import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  ADMIN_OWNER_EMAIL,
  DEFAULT_STORE_CONFIG,
  SEED_REVIEWS,
  STARTER_PARTS,
} from './data/partsCatalog';
import type {
  AdminTeamMember,
  CartItem,
  CustomerFootfall,
  DeviceType,
  NotificationResult,
  Order,
  OrderStatus,
  Part,
  PartCategory,
  Review,
  StoreConfig,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type ActiveSection } from './components/Header';
import { HeroFitmentBar } from './components/HeroFitmentBar';
import { BrandCarousel } from './components/BrandCarousel';
import { PartCard } from './components/PartCard';
import { PartDetailModal } from './components/PartDetailModal';
import { ReviewsHubSection } from './components/ReviewsHubSection';
import { CheckoutDrawer } from './components/CheckoutDrawer';
import { OrderTrackerView } from './components/OrderTrackerView';
import { AdminDashboard, type ExcelSyncRow } from './components/AdminDashboard';
import { Footer } from './components/Footer';

function StorefrontApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [firestoreParts, setFirestoreParts] = useState<Part[]>([]);
  const [partsLoaded, setPartsLoaded] = useState(false);
  const [firestoreReviews, setFirestoreReviews] = useState<Review[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<CustomerFootfall[]>([]);
  const [adminTeam, setAdminTeam] = useState<AdminTeamMember[]>([]);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(DEFAULT_STORE_CONFIG);

  const [activeView, setActiveView] = useState<ActiveSection>('catalog');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMake, setSelectedMake] = useState('All');
  const [selectedYear, setSelectedYear] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState<PartCategory | 'All'>('All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [inStockOnly, setInStockOnly] = useState(false);

  const [inspectedPart, setInspectedPart] = useState<Part | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [reviewsOpenSignal, setReviewsOpenSignal] = useState(0);

  const autoSeededRef = useRef(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const formatAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    const port =
      typeof window !== 'undefined' && window.location.port ? `:${window.location.port}` : ':3000';
    if (code === 'auth/unauthorized-domain') {
      return `Domain "${host}" is not authorized in Firebase Authentication. Open http://localhost${port} or add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`;
    }
    if (code === 'auth/popup-blocked') {
      return 'Your browser blocked the Google Sign-In popup. Allow popups for this site or click "Try Redirect Sign-In" below.';
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Google Sign-In popup was closed before signing in.';
    }
    if (code === 'auth/operation-not-supported-in-this-environment') {
      return 'Google Sign-In requires running the local server via http://localhost (not file://) with cookies/storage enabled.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Network error while reaching Google Authentication. Please check your internet connection.';
    }
    return err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.';
  };

  // 1. Auth State, Redirect Result & Admin Role Resolution
  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      const msg = formatAuthError(err);
      setAuthError(msg);
      showToast(msg);
    });

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setAuthError(null);
      }
      if (nextUser && nextUser.emailVerified) {
        const lowerEmail = (nextUser.email || '').trim().toLowerCase();
        if (lowerEmail === ADMIN_OWNER_EMAIL.toLowerCase()) {
          setIsAdmin(true);
        } else {
          try {
            const [adminUidSnap, adminEmailSnap] = await Promise.all([
              getDoc(doc(db, 'admins', nextUser.uid)),
              lowerEmail ? getDoc(doc(db, 'adminEmails', lowerEmail)) : Promise.resolve(null),
            ]);
            setIsAdmin(
              adminUidSnap.exists() || Boolean(adminEmailSnap && adminEmailSnap.exists())
            );
          } catch {
            setIsAdmin(false);
          }
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // 2. Public Real-Time Listeners (Parts, Reviews, StoreConfig)
  useEffect(() => {
    const partsQuery = query(collection(db, 'parts'), orderBy('name', 'asc'));
    const unsubParts = onSnapshot(
      partsQuery,
      (snap) => {
        const list: Part[] = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            ...(raw as unknown as Omit<Part, 'id'>),
            catalogRef:
              typeof raw.catalogRef === 'string'
                ? raw.catalogRef
                : `PAE-${String(raw.partNumber || d.id)}`,
            id: d.id,
          };
        });
        setFirestoreParts(list);
        setPartsLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'parts');
      }
    );

    const reviewsQuery = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'));
    const unsubReviews = onSnapshot(
      reviewsQuery,
      (snap) => {
        const list: Review[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<Review, 'id'>),
          id: d.id,
        }));
        setFirestoreReviews(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'reviews');
      }
    );

    const unsubConfig = onSnapshot(
      doc(db, 'storeConfig', 'public'),
      (snap) => {
        if (snap.exists()) {
          setStoreConfig(snap.data() as StoreConfig);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'storeConfig/public');
      }
    );

    return () => {
      unsubParts();
      unsubReviews();
      unsubConfig();
    };
  }, []);

  // 3. Auto-seed Starter Catalog into Firestore when Admin signs in and DB is empty
  const seedCatalogToFirestore = async () => {
    if (!user) return;

    const existingPartIds = new Set(firestoreParts.map((p) => p.id));
    const existingReviewIds = new Set(firestoreReviews.map((r) => r.id));

    const partsBatch = writeBatch(db);
    let partsToWrite = 0;
    for (const part of STARTER_PARTS) {
      if (existingPartIds.has(part.id)) continue;
      const { id, ...rest } = part;
      partsBatch.set(doc(db, 'parts', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      partsToWrite += 1;
    }

    partsBatch.set(doc(db, 'storeConfig', 'public'), {
      ...DEFAULT_STORE_CONFIG,
      updatedAt: serverTimestamp(),
    });

    try {
      await partsBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'parts');
    }

    const reviewsBatch = writeBatch(db);
    let reviewsToWrite = 0;
    for (const rev of SEED_REVIEWS) {
      if (existingReviewIds.has(rev.id)) continue;
      const { id, ...rest } = rev;
      reviewsBatch.set(doc(db, 'reviews', id), {
        ...rest,
        userId: user.uid,
        createdAt: serverTimestamp(),
      });
      reviewsToWrite += 1;
    }

    if (reviewsToWrite > 0) {
      try {
        await reviewsBatch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'reviews');
      }
    }

    if (partsToWrite > 0 || reviewsToWrite > 0) {
      showToast('Starter electrical inventory synced to live database.');
    }
  };

  useEffect(() => {
    if (
      authReady &&
      user &&
      isAdmin &&
      partsLoaded &&
      firestoreParts.length === 0 &&
      !autoSeededRef.current
    ) {
      autoSeededRef.current = true;
      void seedCatalogToFirestore();
    }
  }, [authReady, user, isAdmin, partsLoaded, firestoreParts.length]);

  // 4. Protected Real-Time Listeners (Orders & Customers — only when authenticated)
  useEffect(() => {
    if (!authReady || !user) {
      setOrders([]);
      setCustomers([]);
      setAdminTeam([]);
      return;
    }

    const ordersQuery = isAdmin
      ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'orders'), where('userId', '==', user.uid));

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list: Order[] = snap.docs
          .map((d) => ({
            ...(d.data() as Omit<Order, 'id'>),
            id: d.id,
          }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setOrders(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    let unsubCustomers: (() => void) | undefined;
    let unsubAdminTeam: (() => void) | undefined;
    if (isAdmin) {
      const custQuery = query(collection(db, 'customers'), orderBy('updatedAt', 'desc'));
      unsubCustomers = onSnapshot(
        custQuery,
        (snap) => {
          const list: CustomerFootfall[] = snap.docs.map((d) => ({
            ...(d.data() as Omit<CustomerFootfall, 'id'>),
            id: d.id,
          }));
          setCustomers(list);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'customers');
        }
      );

      const adminEmailsQuery = query(collection(db, 'adminEmails'), orderBy('createdAt', 'desc'));
      unsubAdminTeam = onSnapshot(
        adminEmailsQuery,
        (snap) => {
          const list: AdminTeamMember[] = snap.docs.map((d) => ({
            ...(d.data() as Omit<AdminTeamMember, 'id'>),
            id: d.id,
          }));
          setAdminTeam(list);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'adminEmails');
        }
      );
    } else {
      setCustomers([]);
      setAdminTeam([]);
    }

    return () => {
      unsubOrders();
      if (unsubCustomers) unsubCustomers();
      if (unsubAdminTeam) unsubAdminTeam();
    };
  }, [authReady, user, isAdmin]);

  // Active catalog uses live Firestore parts once seeded, falling back to starter dataset on first guest visit
  const activeParts: Part[] = useMemo(() => {
    if (firestoreParts.length > 0) return firestoreParts;
    return STARTER_PARTS;
  }, [firestoreParts]);

  const activeReviews: Review[] = useMemo(() => {
    if (firestoreReviews.length > 0) return firestoreReviews;
    return SEED_REVIEWS;
  }, [firestoreReviews]);

  const firestorePartIds = useMemo(
    () => new Set(firestoreParts.map((p) => p.id)),
    [firestoreParts]
  );

  // Aggregate live ratings per part
  const ratingStatsByPart = useMemo(() => {
    const map = new Map<string, { avg: number; count: number }>();
    const grouped = new Map<string, number[]>();
    for (const r of activeReviews) {
      const arr = grouped.get(r.partId) || [];
      arr.push(r.rating);
      grouped.set(r.partId, arr);
    }
    for (const part of activeParts) {
      const ratings = grouped.get(part.id);
      if (ratings && ratings.length > 0) {
        const sum = ratings.reduce((a, b) => a + b, 0);
        map.set(part.id, { avg: sum / ratings.length, count: ratings.length });
      } else {
        map.set(part.id, { avg: part.avgRating || 4.8, count: part.reviewCount || 0 });
      }
    }
    return map;
  }, [activeParts, activeReviews]);

  // Filtered Parts by Search, Vehicle Make, Model Year, Brand, Category & Stock
  const filteredParts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const yrNum = selectedYear === 'All' ? null : Number(selectedYear);

    return activeParts.filter((part) => {
      if (selectedCategory !== 'All' && part.category !== selectedCategory) return false;
      if (selectedBrand !== 'All' && part.brand.toLowerCase() !== selectedBrand.toLowerCase()) {
        return false;
      }
      if (inStockOnly && part.stockCount <= 0) return false;
      if (
        selectedMake !== 'All' &&
        !part.eligibleMakes.includes(selectedMake) &&
        !part.eligibleMakes.includes('Universal / Multi-Make')
      ) {
        return false;
      }
      if (yrNum !== null && !part.eligibleYears.includes(yrNum)) return false;

      if (q) {
        const haystack = [
          part.name,
          part.partNumber,
          part.model,
          part.brand,
          part.catalogRef,
          part.category,
          ...part.eligibleVehicles,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    activeParts,
    searchQuery,
    selectedMake,
    selectedYear,
    selectedCategory,
    selectedBrand,
    inStockOnly,
  ]);

  const totalInStockUnits = useMemo(
    () => activeParts.reduce((sum, p) => sum + Math.max(0, p.stockCount), 0),
    [activeParts]
  );

  // Sync inspectedPart with live stock/price updates
  const liveInspectedPart = useMemo(() => {
    if (!inspectedPart) return null;
    return activeParts.find((p) => p.id === inspectedPart.id) || inspectedPart;
  }, [inspectedPart, activeParts]);

  const cartQtyByPartId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.part.id, item.qty);
    }
    return map;
  }, [cart]);

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const isTopWindow = typeof window !== 'undefined' && window.self === window.top;
      if (code === 'auth/popup-blocked' && isTopWindow) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const msg = formatAuthError(redirectErr);
          setAuthError(msg);
          showToast(msg);
          return;
        }
      }
      const msg = formatAuthError(err);
      setAuthError(msg);
      showToast(msg);
      console.error('Sign in failed:', err);
    } finally {
      setSigningIn(false);
    }
  };

  const handleRedirectSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      showToast(msg);
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleAddToCart = (part: Part, qtyToAdd = 1) => {
    if (part.stockCount <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.part.id === part.id);
      if (existing) {
        const nextQty = Math.min(part.stockCount, existing.qty + qtyToAdd);
        return prev.map((i) => (i.part.id === part.id ? { ...i, part, qty: nextQty } : i));
      }
      return [...prev, { part, qty: Math.min(part.stockCount, qtyToAdd) }];
    });
    showToast(`Added ${part.partNumber} to Parts Bag`);
  };

  const handleUpdateCartQty = (partId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.part.id !== partId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.part.id === partId ? { ...i, qty: Math.min(i.part.stockCount, nextQty) } : i
      )
    );
  };

  const handlePlaceOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    workshopName: string;
    deliveryAddress: string;
    fulfillmentType: 'Delivery' | 'Store Pickup';
    marketingOptIn: boolean;
    notes: string;
  }): Promise<NotificationResult> => {
    if (!user) throw new Error('Please sign in first.');

    const nowYear = new Date().getFullYear();
    const suffix = String(Math.floor(10000 + Math.random() * 89999));
    const orderNumber = `PAE-${nowYear}-${suffix}`;
    const orderDocId = `ord_${Date.now()}_${suffix}`;

    const orderItems = cart.map((c) => ({
      partId: c.part.id,
      partNumber: c.part.partNumber,
      name: c.part.name,
      price: c.part.price,
      qty: c.qty,
    }));

    const totalAmount = orderItems.reduce((sum, item) => sum + item.price * item.qty, 0);

    // 1. Dispatch WhatsApp/Email Notification payload to backend
    const notifyResp = await fetch('/api/notify-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderNumber,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        workshopName: payload.workshopName,
        deliveryAddress: payload.deliveryAddress,
        fulfillmentType: payload.fulfillmentType,
        marketingOptIn: payload.marketingOptIn,
        notes: payload.notes,
        items: orderItems,
        totalAmount,
        ownerWhatsapp: storeConfig.ownerWhatsapp,
        ownerEmail: storeConfig.ownerEmail,
      }),
    });

    if (!notifyResp.ok) {
      throw new Error('Failed to generate owner order notification.');
    }

    const notifyData = (await notifyResp.json()) as {
      emailDispatched: boolean;
      whatsappWebhookDispatched: boolean;
      whatsappUrl: string;
      mailtoUrl: string;
    };

    // 2. Atomic Firestore WriteBatch: Order + Customer Footfall + Stock Decrement
    const batch = writeBatch(db);

    batch.set(doc(db, 'orders', orderDocId), {
      orderNumber,
      userId: user.uid,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      workshopName: payload.workshopName,
      deliveryAddress: payload.deliveryAddress,
      fulfillmentType: payload.fulfillmentType,
      marketingOptIn: payload.marketingOptIn,
      notes: payload.notes,
      items: orderItems,
      totalAmount,
      status: 'New',
      whatsappNotified: notifyData.whatsappWebhookDispatched,
      emailNotified: notifyData.emailDispatched,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    let previousOrders = 0;
    try {
      const custSnap = await getDoc(doc(db, 'customers', user.uid));
      if (custSnap.exists()) {
        previousOrders = Number((custSnap.data() as CustomerFootfall).totalOrders) || 0;
      }
    } catch {
      previousOrders = 0;
    }

    batch.set(doc(db, 'customers', user.uid), {
      userId: user.uid,
      name: payload.customerName,
      phone: payload.customerPhone,
      workshopName: payload.workshopName,
      marketingOptIn: payload.marketingOptIn,
      lastOrderNumber: orderNumber,
      totalOrders: previousOrders + 1,
      updatedAt: serverTimestamp(),
    });

    for (const item of cart) {
      if (firestorePartIds.has(item.part.id)) {
        const nextStock = Math.max(0, item.part.stockCount - item.qty);
        if (nextStock < item.part.stockCount) {
          batch.update(doc(db, 'parts', item.part.id), {
            stockCount: nextStock,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'orders');
    }

    setCart([]);

    return {
      orderNumber,
      emailDispatched: notifyData.emailDispatched,
      whatsappWebhookDispatched: notifyData.whatsappWebhookDispatched,
      whatsappUrl: notifyData.whatsappUrl,
      mailtoUrl: notifyData.mailtoUrl,
    };
  };

  const handleSubmitReview = async (payload: {
    partId: string;
    vehicleUsed: string;
    deviceType: DeviceType;
    rating: number;
    comment: string;
  }) => {
    if (!user) throw new Error('Sign in required to post reviews.');
    if (!firestorePartIds.has(payload.partId)) {
      throw new Error(
        'Catalog sync pending: Owner must sign in once to initialize live review persistence.'
      );
    }

    const revId = `rev_${Date.now()}_${Math.floor(100 + Math.random() * 899)}`;
    try {
      await setDoc(doc(db, 'reviews', revId), {
        partId: payload.partId,
        userId: user.uid,
        authorName: (user.displayName || 'Verified Buyer').slice(0, 80),
        vehicleUsed: payload.vehicleUsed,
        deviceType: payload.deviceType,
        rating: payload.rating,
        comment: payload.comment,
        verifiedBuyer: true,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reviews/${revId}`);
    }
  };

  const handleUpdatePart = async (
    part: Part,
    updates: Partial<Omit<Part, 'id' | 'createdAt' | 'updatedAt'>>
  ) => {
    try {
      const merged = {
        name: updates.name ?? part.name,
        category: updates.category ?? part.category,
        brand: updates.brand ?? part.brand,
        model: updates.model ?? part.model,
        partNumber: updates.partNumber ?? part.partNumber,
        catalogRef: updates.catalogRef ?? part.catalogRef ?? `PAE-${part.partNumber}`,
        price: updates.price ?? part.price,
        mrp: updates.mrp ?? part.mrp,
        stockCount: updates.stockCount ?? part.stockCount,
        voltage: updates.voltage ?? part.voltage,
        warranty: updates.warranty ?? part.warranty,
        description: updates.description ?? part.description,
        imageUrl: updates.imageUrl ?? part.imageUrl,
        visualType: updates.visualType ?? part.visualType,
        eligibleMakes: updates.eligibleMakes ?? part.eligibleMakes,
        eligibleYears: updates.eligibleYears ?? part.eligibleYears,
        eligibleVehicles: updates.eligibleVehicles ?? part.eligibleVehicles,
        avgRating: updates.avgRating ?? part.avgRating,
        reviewCount: updates.reviewCount ?? part.reviewCount,
        createdAt: part.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'parts', part.id), merged);
      showToast(`Saved ${merged.partNumber} to live inventory.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `parts/${part.id}`);
    }
  };

  const handleCreatePart = async (part: Omit<Part, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newId = `part_${Date.now()}`;
    try {
      await setDoc(doc(db, 'parts', newId), {
        ...part,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('New electrical part added to live inventory.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `parts/${newId}`);
    }
  };

  const handleBulkSyncParts = async (rows: ExcelSyncRow[]) => {
    const CHUNK_SIZE = 350;
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((row, idx) => {
        if (row.existingPart && firestorePartIds.has(row.existingPart.id)) {
          batch.set(doc(db, 'parts', row.existingPart.id), {
            ...row.data,
            createdAt: row.existingPart.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const safeId = `part_${row.data.partNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}_${i + idx}`;
          batch.set(doc(db, 'parts', safeId), {
            ...row.data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'parts');
      }
    }
    showToast(`Excel sync complete: ${rows.length} inventory rows updated.`);
  };

  const handleDeletePart = async (partId: string) => {
    try {
      await deleteDoc(doc(db, 'parts', partId));
      showToast('Part removed from inventory.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `parts/${partId}`);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await setDoc(
        doc(db, 'orders', orderId),
        {
          status,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast(`Order marked as ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleSaveStoreConfig = async (config: Omit<StoreConfig, 'updatedAt'>) => {
    try {
      await setDoc(doc(db, 'storeConfig', 'public'), {
        ...config,
        updatedAt: serverTimestamp(),
      });
      showToast('Owner notification channels saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storeConfig/public');
    }
  };

  const handleAddAdminMember = async (payload: {
    email: string;
    name: string;
    role: 'owner' | 'manager';
  }) => {
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!/^[^\s/]+@[^\s/]+\.[^\s/]+$/.test(cleanEmail) || cleanEmail.length > 150) {
      throw new Error('Please enter a valid Google or Gmail address.');
    }
    if (cleanEmail === ADMIN_OWNER_EMAIL.toLowerCase()) {
      throw new Error(`${ADMIN_OWNER_EMAIL} is already the Primary Owner.`);
    }

    const existing = adminTeam.find((m) => m.email.toLowerCase() === cleanEmail);

    try {
      await setDoc(doc(db, 'adminEmails', cleanEmail), {
        email: cleanEmail,
        name: payload.name.trim().slice(0, 80),
        role: payload.role,
        addedBy: (user?.email || ADMIN_OWNER_EMAIL).toLowerCase().slice(0, 150),
        createdAt: existing?.createdAt || serverTimestamp(),
      });
      showToast(existing ? `Updated ${cleanEmail} role.` : `Added ${cleanEmail} to Admin Team.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `adminEmails/${cleanEmail}`);
    }
  };

  const handleRemoveAdminMember = async (emailId: string) => {
    if (emailId === ADMIN_OWNER_EMAIL.toLowerCase()) return;
    try {
      await deleteDoc(doc(db, 'adminEmails', emailId));
      showToast(`Removed ${emailId} from Admin Team.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `adminEmails/${emailId}`);
    }
  };

  const handleNavigate = (section: ActiveSection) => {
    setActiveView(section);
    if (section === 'fitment') {
      setTimeout(() => {
        document.getElementById('fitment-bar')?.scrollIntoView({ behavior: 'smooth' });
        document.getElementById('part-search')?.focus();
      }, 40);
    } else if (section === 'reviews') {
      setReviewsOpenSignal((prev) => prev + 1);
      setTimeout(() => {
        document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const cartItemCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        cartCount={cartItemCount}
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'orders' ? (
          <OrderTrackerView
            user={user}
            orders={orders}
            storeConfig={storeConfig}
            onSignIn={handleSignIn}
          />
        ) : activeView === 'admin' ? (
          <AdminDashboard
            user={user}
            isAdmin={isAdmin}
            parts={activeParts}
            firestorePartsCount={firestoreParts.length}
            orders={orders}
            customers={customers}
            adminTeam={adminTeam}
            storeConfig={storeConfig}
            signingIn={signingIn}
            authError={authError}
            onSignIn={handleSignIn}
            onRedirectSignIn={handleRedirectSignIn}
            onSignOut={handleSignOut}
            onSeedCatalog={seedCatalogToFirestore}
            onUpdatePart={handleUpdatePart}
            onCreatePart={handleCreatePart}
            onBulkSyncParts={handleBulkSyncParts}
            onDeletePart={handleDeletePart}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onSaveStoreConfig={handleSaveStoreConfig}
            onAddAdminMember={handleAddAdminMember}
            onRemoveAdminMember={handleRemoveAdminMember}
          />
        ) : (
          <>
            <HeroFitmentBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedMake={selectedMake}
              onMakeChange={setSelectedMake}
              selectedYear={selectedYear}
              onYearChange={setSelectedYear}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              inStockOnly={inStockOnly}
              onInStockOnlyChange={setInStockOnly}
              totalMatching={filteredParts.length}
              totalInStockUnits={totalInStockUnits}
              onResetFilters={() => {
                setSearchQuery('');
                setSelectedMake('All');
                setSelectedYear('All');
                setSelectedCategory('All');
                setSelectedBrand('All');
                setInStockOnly(false);
              }}
              onBrowseCatalog={() => {
                document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            <BrandCarousel
              selectedBrand={selectedBrand}
              onSelectBrand={(b) => {
                setSelectedBrand(b);
                document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            {/* Featured Electrical Parts Catalog Grid */}
            <section id="catalog" className="py-10 sm:py-12">
              <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                      Live Electrical &amp; Lighting Inventory
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      Showing <span className="font-semibold tabular-nums">{filteredParts.length}</span>{' '}
                      of {activeParts.length} parts
                      {selectedBrand !== 'All' ? ` · Brand: ${selectedBrand}` : ''} · Click any
                      item for full fitment &amp; technician reviews
                    </p>
                  </div>
                </div>

                {filteredParts.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                    <p className="font-display text-lg font-semibold text-slate-900">
                      No electrical parts match your current filter
                    </p>
                    <p className="text-sm text-slate-500">
                      Try clearing the vehicle year, brand filter, or searching by OEM prefix (e.g.
                      31400, 92101, Bosch, Lumax).
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedMake('All');
                        setSelectedYear('All');
                        setSelectedCategory('All');
                        setSelectedBrand('All');
                        setInStockOnly(false);
                      }}
                      className="px-4 py-2.5 text-xs font-semibold bg-slate-900 text-white rounded-lg cursor-pointer"
                    >
                      Show All Catalog Parts
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredParts.map((part) => {
                      const stats = ratingStatsByPart.get(part.id) || {
                        avg: part.avgRating,
                        count: part.reviewCount,
                      };
                      return (
                        <PartCard
                          key={part.id}
                          part={part}
                          liveRating={stats.avg}
                          liveReviewCount={stats.count}
                          cartQty={cartQtyByPartId.get(part.id) || 0}
                          onInspect={(p) => setInspectedPart(p)}
                          onAddToCart={(p) => handleAddToCart(p, 1)}
                          onUpdateCartQty={handleUpdateCartQty}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <ReviewsHubSection
              reviews={activeReviews}
              parts={activeParts}
              openMobileSignal={reviewsOpenSignal}
              onInspectPart={(p) => setInspectedPart(p)}
            />
          </>
        )}
      </main>

      <Footer
        storeConfig={storeConfig}
        onNavigateCatalog={() => handleNavigate('catalog')}
        onNavigateOrders={() => handleNavigate('orders')}
        onNavigateAdmin={() => handleNavigate('admin')}
      />

      {liveInspectedPart && (
        <PartDetailModal
          part={liveInspectedPart}
          reviews={activeReviews.filter((r) => r.partId === liveInspectedPart.id)}
          liveRating={(ratingStatsByPart.get(liveInspectedPart.id) || { avg: 4.8 }).avg}
          liveReviewCount={(ratingStatsByPart.get(liveInspectedPart.id) || { count: 0 }).count}
          user={user}
          onSignIn={handleSignIn}
          onClose={() => setInspectedPart(null)}
          onAddToCart={handleAddToCart}
          onSubmitReview={handleSubmitReview}
        />
      )}

      <CheckoutDrawer
        open={cartOpen}
        items={cart}
        user={user}
        storeConfig={storeConfig}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={(partId) => setCart((prev) => prev.filter((i) => i.part.id !== partId))}
        onSignIn={handleSignIn}
        onPlaceOrder={handlePlaceOrder}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 px-4 py-3 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-medium shadow-lg border border-slate-700"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
