"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import styles from "./staff.module.css";

type StaffUser = { id: number; name: string; email: string; role: "manager" | "employee" };
type Product = { id: number; sku: string; title: string; artist: string; format: string; price: string | number; stock: number; is_active: boolean };
type Order = {
  id: number;
  order_number: string;
  source: string;
  status: string;
  estimated_total: string;
  created_at: string;
  customer_note: string | null;
  customer: { name: string; email: string | null; phone: string | null };
  items: { product_name: string; format: string; unit_price: string; quantity: number }[];
  assignee: { id: number; name: string } | null;
  notes: { id: number; note: string; user: { name: string } | null; created_at: string }[];
};

const statuses = [
  ["new", "Nuevo"], ["contacting", "En seguimiento"], ["confirmed", "Confirmado"],
  ["preparing", "Preparando"], ["ready", "Listo para entregar"], ["delivered", "Entregado"], ["cancelled", "Cancelado"],
] as const;
const statusTransitions: Record<string, string[]> = {
  new: ["contacting", "confirmed", "cancelled"], contacting: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"], preparing: ["ready", "cancelled"],
  ready: ["delivered", "cancelled"], delivered: [], cancelled: [],
};
const editableStatuses = (current: string) => statuses.filter(([value]) => value === current || statusTransitions[current]?.includes(value));
const sources = [["", "Todos los canales"], ["web", "Catálogo web"], ["instagram", "Instagram"], ["facebook", "Facebook"], ["store", "Tienda física"]] as const;

async function api(path: string, init?: RequestInit) {
  const response = await fetch(`/api/staff${path}`, { ...init, headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers }, cache: "no-store" });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message ?? "No se pudo completar la solicitud.");
  return result;
}

export default function StaffPage() {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState({ currentPage: 1, lastPage: 1, from: 0 as number | null, to: 0 as number | null, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isOrderOpen, setIsOrderOpen] = useState(false);
  const [isProductOpen, setIsProductOpen] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState<Record<number, string>>({});
  const [draftNote, setDraftNote] = useState<Record<number, string>>({});
  const [manualQuantities, setManualQuantities] = useState<Record<number, number>>({});
  const [notice, setNotice] = useState("");

  const metrics = useMemo(() => ({
    total: orders.length,
    new: orders.filter((order) => order.status === "new").length,
    active: orders.filter((order) => ["contacting", "confirmed", "preparing", "ready"].includes(order.status)).length,
    delivered: orders.filter((order) => order.status === "delivered").length,
  }), [orders]);

  async function loadOrders(filters = { status: statusFilter, source: sourceFilter, search }, page = pagination.currentPage) {
    const params = new URLSearchParams();
    params.set("page", String(page));
    if (filters.status) params.set("status", filters.status);
    if (filters.source) params.set("source", filters.source);
    if (filters.search.trim()) params.set("search", filters.search.trim());
    const result = await api(`/orders?${params.toString()}`);
    setOrders(result.data ?? []);
    setDraftStatus(Object.fromEntries((result.data ?? []).map((order: Order) => [order.id, order.status])));
    setPagination({ currentPage: result.current_page ?? 1, lastPage: result.last_page ?? 1, from: result.from ?? 0, to: result.to ?? 0, total: result.total ?? 0 });
  }

  async function loadProducts() {
    const result = await api("/products");
    setProducts(result.data ?? []);
  }

  useEffect(() => {
    api("/me").then(async (result) => {
      setUser(result.user);
      await Promise.all([loadOrders(), loadProducts()]);
    }).catch(() => setUser(null)).finally(() => setIsLoading(false));
    // Initial session check only; filters reload below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const fields = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/staff/login", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ email: fields.get("email"), password: fields.get("password") }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "No se pudo iniciar sesión.");
      setUser(result.user); await Promise.all([loadOrders(), loadProducts()]);
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudo iniciar sesión."); }
  }

  async function signOut() {
    await fetch("/api/staff/logout", { method: "POST" });
    setUser(null); setOrders([]); setProducts([]);
  }

  async function saveStatus(order: Order) {
    setError(""); setNotice("");
    try {
      const result = await api(`/orders/${order.id}/status`, { method: "PATCH", body: JSON.stringify({ status: draftStatus[order.id] ?? order.status, note: draftNote[order.id] || undefined }) });
      setNotice(`Pedido ${result.data.order_number} actualizado.`); setDraftNote((current) => ({ ...current, [order.id]: "" })); await loadOrders(); await loadProducts();
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudo actualizar el pedido."); }
  }

  async function submitManualOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!String(form.get("phone") ?? "").trim() && !String(form.get("email") ?? "").trim()) {
      setError("Ingresá al menos un medio de contacto: teléfono o correo."); return;
    }
    const items = Object.entries(manualQuantities).filter(([, quantity]) => quantity > 0).map(([product_id, quantity]) => ({ product_id: Number(product_id), quantity }));
    if (!items.length) { setError("Elegí al menos un producto."); return; }
    try {
      const result = await api("/orders", { method: "POST", body: JSON.stringify({ customer: { name: form.get("name"), email: form.get("email") || null, phone: form.get("phone") || null }, source: form.get("source"), items, customer_note: form.get("note") || null }) });
      setNotice(`Pedido ${result.data.order_number} registrado.`); setIsOrderOpen(false); setManualQuantities({}); formElement.reset(); await loadOrders(undefined, 1); await loadProducts();
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudo registrar el pedido."); }
  }

  async function updateProduct(product: Product, patch: Partial<Product>) {
    setError(""); setNotice("");
    try {
      await api(`/products/${product.id}`, { method: "PUT", body: JSON.stringify(patch) });
      setNotice(`${product.title} actualizado.`); await loadProducts();
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudo actualizar el producto."); }
  }

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await api("/products", { method: "POST", body: JSON.stringify({ sku: form.get("sku"), title: form.get("title"), artist: form.get("artist"), format: form.get("format"), description: form.get("description") || null, price: Number(form.get("price")), stock: Number(form.get("stock")), cover_color: form.get("cover_color"), is_active: true }) });
      setNotice("Producto agregado al catálogo."); setIsProductOpen(false); formElement.reset(); await loadProducts();
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudo agregar el producto."); }
  }

  if (isLoading) return <main className={styles.loading}>Preparando el panel de Surco…</main>;
  if (!user) return <main className={styles.loginShell}>
    <Link href="/" className={styles.backLink}>← Volver al catálogo</Link>
    <section className={styles.loginCard}>
      <div className={styles.loginMark}>S</div><p className={styles.kicker}>ESPACIO DEL EQUIPO</p><h1>Bienvenido<br/><em>de vuelta.</em></h1>
      <p className={styles.loginCopy}>Iniciá sesión para revisar pedidos y dar seguimiento a tus clientes.</p>
      {error && <div className={styles.error}>{error}</div>}
      <form onSubmit={signIn} className={styles.form}>
        <label>Correo<input type="email" name="email" required autoComplete="username" placeholder="equipo@surco.com"/></label>
        <label>Contraseña<input type="password" name="password" required autoComplete="current-password"/></label>
        <button className={styles.primaryButton}>Entrar al panel <span>→</span></button>
      </form>
      <p className={styles.loginFoot}>Solo personal autorizado puede acceder a los pedidos.</p>
    </section>
  </main>;

  return <main className={styles.dashboard}>
    <aside className={styles.sidebar}>
      <Link href="/" className={styles.brand}><span className={styles.brandDisc}>S</span><span>SURCO<small>TIENDA DE MÚSICA</small></span></Link>
      <p className={styles.sideLabel}>GESTIÓN</p>
      <button className={`${styles.sideItem} ${!isCatalogOpen ? styles.sideActive : ""}`} onClick={() => setIsCatalogOpen(false)}>▤ <span>Pedidos</span></button>
      {user.role === "manager" && <button className={`${styles.sideItem} ${isCatalogOpen ? styles.sideActive : ""}`} onClick={() => setIsCatalogOpen(true)}>◈ <span>Catálogo</span></button>}
      <div className={styles.sideBottom}><div className={styles.avatar}>{user.name.slice(0, 1).toUpperCase()}</div><div className={styles.userInfo}><strong>{user.name}</strong><small>{user.role === "manager" ? "Encargado" : "Empleado"}</small></div><button className={styles.logout} onClick={signOut} aria-label="Cerrar sesión">↗</button></div>
    </aside>
    <section className={styles.mainPanel}>
      <header className={styles.topbar}><div><p className={styles.kicker}>SURCO · ADMINISTRACIÓN</p><h1>{isCatalogOpen ? "Catálogo" : "Pedidos"}</h1></div><div className={styles.topActions}><span className={styles.today}>{new Intl.DateTimeFormat("es-SV", { dateStyle: "medium" }).format(new Date())}</span>{!isCatalogOpen && <button className={styles.primaryButton} onClick={() => setIsOrderOpen(true)}>＋ Registrar pedido</button>}</div></header>
      {notice && <div className={styles.success}>{notice}<button onClick={() => setNotice("")}>×</button></div>}
      {error && <div className={styles.error}>{error}<button onClick={() => setError("")}>×</button></div>}
      {isCatalogOpen ? <section className={styles.catalogPanel}>
        <div className={styles.panelIntro}><div><h2>Productos de la tienda</h2><p>Actualizá precio, existencias y visibilidad en el catálogo.</p></div><span>{products.length} PRODUCTOS</span><button className={styles.primaryButton} onClick={() => setIsProductOpen(true)}>＋ Agregar</button></div>
        <div className={styles.productTable}>{products.map((product) => <article className={styles.productRow} key={product.id}><div className={styles.productIdentity}><div className={styles.productSwatch}>{product.format === "vinyl" ? "◉" : product.format === "cd" ? "◎" : "◇"}</div><div><strong>{product.title}</strong><small>{product.artist} · {product.sku}</small></div></div><label className={styles.inlineField}>Precio <span>$</span><input type="number" min="0" step="0.01" defaultValue={Number(product.price)} onBlur={(event) => Number(event.target.value) !== Number(product.price) && updateProduct(product, { price: Number(event.target.value) })}/></label><label className={styles.inlineField}>Existencias<input type="number" min="0" step="1" defaultValue={product.stock} onBlur={(event) => Number(event.target.value) !== product.stock && updateProduct(product, { stock: Number(event.target.value) })}/></label><label className={styles.toggleField}><input type="checkbox" checked={product.is_active} onChange={(event) => updateProduct(product, { is_active: event.target.checked })}/> En catálogo</label></article>)}</div>
      </section> : <>
        <section className={styles.metrics}>
          <article><span>Solicitudes en pantalla</span><strong>{metrics.total}</strong><small>según filtros actuales</small></article>
          <article><span>Nuevos</span><strong>{metrics.new}</strong><small>requieren primera revisión</small></article>
          <article><span>En proceso</span><strong>{metrics.active}</strong><small>con seguimiento abierto</small></article>
          <article><span>Entregados</span><strong>{metrics.delivered}</strong><small>completados</small></article>
        </section>
        <section className={styles.ordersPanel}>
          <div className={styles.panelHeading}><div><h2>Bandeja de pedidos</h2><p>Solicitudes del catálogo, redes sociales y tienda.</p></div><button className={styles.refresh} onClick={() => loadOrders().catch((err) => setError(err.message))}>↻ Actualizar</button></div>
          <div className={styles.filters}>
            <label className={styles.searchBox}>⌕<input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => {
              if (event.key === "Enter") {
                setPagination((current) => ({ ...current, currentPage: 1 }));
                loadOrders({ status: statusFilter, source: sourceFilter, search }, 1).catch((err) => setError(err.message));
              }
            }} placeholder="Buscar cliente o pedido"/></label>
            <select value={sourceFilter} onChange={(event) => {
              const value = event.target.value; setSourceFilter(value); setPagination((current) => ({ ...current, currentPage: 1 }));
              loadOrders({ status: statusFilter, source: value, search }, 1).catch((err) => setError(err.message));
            }}>{sources.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>
            <select value={statusFilter} onChange={(event) => {
              const value = event.target.value; setStatusFilter(value); setPagination((current) => ({ ...current, currentPage: 1 }));
              loadOrders({ status: value, source: sourceFilter, search }, 1).catch((err) => setError(err.message));
            }}><option value="">Todos los estados</option>{statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </div>
          <div className={styles.orderList}>{orders.map((order) => <article className={styles.orderCard} key={order.id}>
            <div className={styles.orderTop}><div><strong className={styles.orderNumber}>{order.order_number}</strong><span className={styles.orderDate}>{new Intl.DateTimeFormat("es-SV", { dateStyle: "medium", timeStyle: "short" }).format(new Date(order.created_at))}</span></div><span className={`${styles.sourceTag} ${styles[`source_${order.source}`] ?? ""}`}>{sources.find(([value]) => value === order.source)?.[1] ?? order.source}</span></div>
            <div className={styles.orderBody}><div className={styles.customerBlock}><strong>{order.customer.name}</strong><span>{order.customer.phone || order.customer.email}</span><small>{order.assignee ? `Asignado a ${order.assignee.name}` : "Sin asignar"}</small></div><div className={styles.itemsBlock}>{order.items.map((item, index) => <span key={`${order.id}-${index}`}>{item.quantity} × {item.product_name}</span>)}</div><strong className={styles.orderTotal}>${Number(order.estimated_total).toFixed(2)}</strong></div>
            <div className={styles.orderBottom}><div className={styles.statusControls}><select value={draftStatus[order.id] ?? order.status} onChange={(event) => setDraftStatus((current) => ({ ...current, [order.id]: event.target.value }))}>{editableStatuses(order.status).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><input value={draftNote[order.id] ?? ""} onChange={(event) => setDraftNote((current) => ({ ...current, [order.id]: event.target.value }))} placeholder="Nota de seguimiento (opcional)" maxLength={1000}/><button onClick={() => saveStatus(order)} disabled={(draftStatus[order.id] ?? order.status) === order.status && !draftNote[order.id]}>Guardar cambio</button></div><span className={`${styles.statusPill} ${styles[`status_${order.status}`] ?? ""}`}>{statuses.find(([value]) => value === order.status)?.[1] ?? order.status}</span></div>
            {order.customer_note && <div className={styles.customerNote}>Nota del cliente: “{order.customer_note}”</div>}
            {order.notes.length > 0 && <div className={styles.lastNote}>Última nota: “{order.notes[order.notes.length - 1].note}”</div>}
          </article>)}{orders.length === 0 && <div className={styles.emptyState}><span>◉</span><strong>No hay pedidos para mostrar</strong><p>Cuando llegue una solicitud, aparecerá aquí para que el equipo le dé seguimiento.</p></div>}</div>
          <div className={styles.pagination}>
            <span>{pagination.total ? `Mostrando ${pagination.from}–${pagination.to} de ${pagination.total} pedidos` : "0 pedidos"}</span>
            <div><button onClick={() => loadOrders(undefined, pagination.currentPage - 1).catch((err) => setError(err.message))} disabled={pagination.currentPage <= 1}>← Anterior</button><small>Página {pagination.currentPage} de {pagination.lastPage}</small><button onClick={() => loadOrders(undefined, pagination.currentPage + 1).catch((err) => setError(err.message))} disabled={pagination.currentPage >= pagination.lastPage}>Siguiente →</button></div>
          </div>
        </section>
      </>}
    </section>

    {isOrderOpen && <div className={styles.modalBackdrop} onMouseDown={(event) => event.target === event.currentTarget && setIsOrderOpen(false)}><section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="manual-order-title"><button className={styles.modalClose} onClick={() => setIsOrderOpen(false)}>×</button><p className={styles.kicker}>REGISTRO INTERNO</p><h2 id="manual-order-title">Nuevo pedido</h2><p className={styles.modalIntro}>Ingresá una solicitud recibida por redes o en la tienda.</p><form className={styles.form} onSubmit={submitManualOrder}>
      <label>Nombre del cliente<input name="name" required maxLength={120} placeholder="Nombre completo"/></label><div className={styles.twoFields}><label>Teléfono<input name="phone" maxLength={30} placeholder="0000-0000"/></label><label>Correo<input name="email" type="email" maxLength={180} placeholder="cliente@correo.com"/></label></div><small className={styles.hint}>Se requiere teléfono o correo.</small>
      <label>Canal de origen<select name="source" defaultValue="instagram"><option value="instagram">Instagram</option><option value="facebook">Facebook</option><option value="store">Tienda física</option></select></label>
      <div className={styles.productPicker}><span>Productos y cantidades</span>{products.filter((product) => product.is_active && product.stock > 0).map((product) => <label className={styles.productPickRow} key={product.id}><span><input type="checkbox" checked={(manualQuantities[product.id] ?? 0) > 0} onChange={(event) => setManualQuantities((current) => ({ ...current, [product.id]: event.target.checked ? 1 : 0 }))}/>{product.title} <small>${Number(product.price).toFixed(2)} · {product.stock} disponibles</small></span>{(manualQuantities[product.id] ?? 0) > 0 && <input aria-label={`Cantidad de ${product.title}`} type="number" min="1" max={product.stock} value={manualQuantities[product.id]} onChange={(event) => setManualQuantities((current) => ({ ...current, [product.id]: Math.max(1, Math.min(product.stock, Number(event.target.value))) }))}/>}</label>)}{!products.some((product) => product.is_active && product.stock > 0) && <small>No hay productos disponibles para registrar.</small>}</div>
      <label>Nota <span className={styles.hint}>Opcional</span><textarea name="note" rows={2} maxLength={500} placeholder="Detalle del pedido o seguimiento"/></label><button className={styles.primaryButton}>Guardar solicitud <span>→</span></button>
    </form></section></div>}
    {isProductOpen && <div className={styles.modalBackdrop} onMouseDown={(event) => event.target === event.currentTarget && setIsProductOpen(false)}><section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="new-product-title"><button className={styles.modalClose} onClick={() => setIsProductOpen(false)}>×</button><p className={styles.kicker}>CATÁLOGO</p><h2 id="new-product-title">Nuevo producto</h2><p className={styles.modalIntro}>Agregá un artículo para que aparezca en el catálogo web.</p><form className={styles.form} onSubmit={submitProduct}>
      <div className={styles.twoFields}><label>Código<input name="sku" required maxLength={40} placeholder="SUR-VNL-007"/></label><label>Formato<select name="format" defaultValue="vinyl"><option value="vinyl">Vinilo</option><option value="cd">CD</option><option value="accessory">Accesorio</option></select></label></div><label>Nombre del producto<input name="title" required maxLength={160} placeholder="Título del disco"/></label><label>Artista<input name="artist" required maxLength={160} placeholder="Nombre del artista"/></label><div className={styles.twoFields}><label>Precio (USD)<input name="price" type="number" required min="0" step="0.01"/></label><label>Existencias<input name="stock" type="number" required min="0" step="1"/></label></div><label>Descripción <span className={styles.hint}>Opcional</span><textarea name="description" rows={2} maxLength={2000} placeholder="Edición, condición u otros detalles"/></label><label>Color de portada<select name="cover_color" defaultValue="plum"><option value="plum">Ciruela</option><option value="citrus">Cítrico</option><option value="ocean">Océano</option><option value="coral">Coral</option><option value="stone">Piedra</option><option value="amber">Ámbar</option></select></label><button className={styles.primaryButton}>Agregar al catálogo <span>→</span></button>
    </form></section></div>}
  </main>;
}
