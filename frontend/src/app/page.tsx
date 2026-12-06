"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Product = {
  id: number;
  title: string;
  artist: string;
  format: "Vinilo" | "CD" | "Accesorios";
  price: number;
  stock: number;
  color: string;
  label: string;
};

const fallbackProducts: Product[] = [
  { id: 1, title: "Noche en la ciudad", artist: "Luz de Medianoche", format: "Vinilo", price: 32, stock: 4, color: "plum", label: "EDICIÓN 01" },
  { id: 2, title: "Frecuencia Tropical", artist: "Los Navegantes", format: "CD", price: 14, stock: 8, color: "citrus", label: "REMASTERIZADO" },
  { id: 3, title: "Ritual de domingo", artist: "Selva Eléctrica", format: "Vinilo", price: 38, stock: 2, color: "ocean", label: "PRENSA LIMITADA" },
  { id: 4, title: "Lado B: Sesiones", artist: "Marea Roja", format: "CD", price: 12, stock: 6, color: "coral", label: "COLECCIÓN" },
  { id: 5, title: "Aguja universal", artist: "Audio / accesorios", format: "Accesorios", price: 18, stock: 3, color: "stone", label: "ACCESORIOS" },
  { id: 6, title: "Círculo de luz", artist: "Casa Solar", format: "Vinilo", price: 35, stock: 5, color: "amber", label: "NOVEDAD" },
];

const categories = ["Todo", "Vinilo", "CD", "Accesorios"] as const;
const cartStorageKey = "surco_cart_v1";

export default function Home() {
  const [products, setProducts] = useState<Product[]>(fallbackProducts);
  const [activeCategory, setActiveCategory] = useState<(typeof categories)[number]>("Todo");
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [cartReady, setCartReady] = useState(false);
  const [isOrderOpen, setIsOrderOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const visibleProducts = useMemo(
    () => activeCategory === "Todo" ? products : products.filter((product) => product.format === activeCategory),
    [activeCategory, products],
  );
  const selectedProducts = products.filter((product) => (quantities[product.id] ?? 0) > 0);
  const totalItems = selectedProducts.reduce((sum, product) => sum + (quantities[product.id] ?? 0), 0);
  const estimatedTotal = selectedProducts.reduce((sum, product) => sum + product.price * (quantities[product.id] ?? 0), 0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedCart = window.localStorage.getItem(cartStorageKey);
        if (savedCart) {
          const parsed: unknown = JSON.parse(savedCart);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            const restored = Object.fromEntries(
              Object.entries(parsed).flatMap(([id, quantity]) =>
                /^\d+$/.test(id) && Number.isInteger(quantity) && Number(quantity) > 0
                  ? [[Number(id), Math.min(9, Number(quantity))]]
                  : [],
              ),
            );
            setQuantities(restored);
          }
        }
      } catch {
        try { window.localStorage.removeItem(cartStorageKey); } catch { /* Storage may be disabled by the browser. */ }
      } finally {
        setCartReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!cartReady) return;
    try { window.localStorage.setItem(cartStorageKey, JSON.stringify(quantities)); } catch { /* The cart still works until this page closes. */ }
  }, [cartReady, quantities]);

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!apiUrl) return;
    fetch(`${apiUrl}/api/products`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json();
        const formatNames: Record<string, Product["format"]> = { vinyl: "Vinilo", cd: "CD", accessory: "Accesorios" };
        if (Array.isArray(result.data) && result.data.length) {
          setProducts(result.data.map((product: Record<string, unknown>) => ({
            id: Number(product.id), title: String(product.title), artist: String(product.artist),
            format: formatNames[String(product.format)] ?? "Vinilo", price: Number(product.price),
            stock: Number(product.stock), color: String(product.cover_color ?? "plum"), label: String(product.sku ?? "SURCO SELECTS"),
          })));
        }
      })
      .catch(() => undefined);
  }, []);

  function changeQuantity(productId: number, delta: number) {
    setQuantities((current) => {
      const next = Math.max(0, Math.min(9, (current[productId] ?? 0) + delta));
      return { ...current, [productId]: next };
    });
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!String(form.get("email") ?? "").trim() && !String(form.get("phone") ?? "").trim()) {
      setMessage("Dejanos al menos un medio de contacto: teléfono o correo.");
      setIsSubmitting(false);
      return;
    }
    const payload = {
      customer: {
        name: String(form.get("name") ?? "").trim(),
        email: String(form.get("email") ?? "").trim() || null,
        phone: String(form.get("phone") ?? "").trim() || null,
      },
      items: selectedProducts.map((product) => ({ product_id: product.id, quantity: quantities[product.id] })),
      source: "web",
      customer_note: String(form.get("note") ?? "").trim() || null,
    };

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      if (!apiUrl) throw new Error("La tienda aún no está conectada al servicio de pedidos.");
      const response = await fetch(`${apiUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "No pudimos registrar tu solicitud. Revisá los datos e intentá de nuevo.");
      setMessage(`¡Listo! Recibimos tu solicitud${result.order_number ? ` #${result.order_number}` : ""}. La tienda te contactará para confirmar disponibilidad y entrega.`);
      setQuantities({});
      setIsOrderOpen(false);
      formElement.reset();
    } catch (error) {
      setMessage(error instanceof TypeError
        ? "No pudimos conectar con la tienda. Verificá que el servicio de pedidos esté encendido e intentá de nuevo."
        : error instanceof Error ? error.message : "Ocurrió un problema. Intentá de nuevo en un momento.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="store-shell">
      <div className="announcement"><span>DISCOS PARA ESCUCHAR CON CALMA</span><span>San Salvador · Pedidos por catálogo y redes</span></div>
      <header className="site-header">
        <a className="wordmark" href="#inicio" aria-label="Surco, inicio"><span className="record-mark">S</span><span>SURCO<span className="wordmark-dot">.</span><small>TIENDA DE MÚSICA</small></span></a>
        <nav className="main-nav" aria-label="Navegación principal"><a href="#catalogo">Catálogo</a><a href="#nosotros">La tienda</a><a href="#contacto">Contacto</a></nav>
        <button className="cart-button" onClick={() => setIsOrderOpen(true)} disabled={!totalItems} aria-label={`Revisar pedido, ${totalItems} productos`}>
          <span className="bag-icon">▱</span> Mi pedido <span className="cart-count">{totalItems}</span>
        </button>
      </header>

      <section className="hero" id="inicio">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line"/> SELECCIÓN INDEPENDIENTE · EL SALVADOR</p>
          <h1>La música también<br/><em>se colecciona.</em></h1>
          <p className="hero-description">Vinilos, CD y pequeños hallazgos para quienes todavía disfrutan encontrar su próximo disco favorito.</p>
          <a className="primary-link" href="#catalogo">Explorar catálogo <span aria-hidden="true">↘</span></a>
          <div className="hero-meta"><span>01 / 06</span><span className="meta-rule"/><span>NUEVOS INGRESOS CADA SEMANA</span></div>
        </div>
        <div className="hero-art" aria-label="Ilustración de un disco de vinilo" role="img">
          <div className="sun-disc"><div className="groove groove-one"/><div className="groove groove-two"/><div className="groove groove-three"/><div className="record-center"><span>SURCO</span><b>STEREO<br/>33 RPM</b></div></div>
          <div className="hero-sticker">LADO A<br/><strong>BUEN<br/>GUSTO</strong></div>
          <div className="hero-caption">SONIDO<br/>CON HISTORIA</div>
        </div>
      </section>

      <section className="catalog-section" id="catalogo">
        <div className="section-heading"><div><p className="eyebrow dark-eyebrow">NUESTRA SELECCIÓN</p><h2>Encontrá tu próximo <em>favorito.</em></h2></div><p className="section-note">Una selección curada de música<br/>para escuchar una y otra vez.</p></div>
        <div className="catalog-toolbar"><div className="category-tabs" aria-label="Filtrar catálogo">{categories.map((category) => <button key={category} onClick={() => setActiveCategory(category)} className={activeCategory === category ? "category-tab active" : "category-tab"}>{category}</button>)}</div><span className="catalog-count">{visibleProducts.length} PRODUCTOS</span></div>
        <div className="product-grid">
          {visibleProducts.map((product, index) => (
            <article className="product-card" key={product.id}>
              <div className={`product-art art-${product.color}`}>
                <span className="product-label">{product.label}</span>
                <div className="cover-art"><span className="cover-kicker">{String(index + 1).padStart(2, "0")} / SURCO SELECTS</span><strong>{product.title}</strong><i>{product.artist}</i></div>
                {product.format === "Vinilo" && <div className="mini-record"><div/></div>}
                <span className="format-chip">{product.format}</span>
              </div>
              <div className="product-details"><div><h3>{product.title}</h3><p>{product.artist}</p></div><strong className="price">${product.price.toFixed(2)}</strong></div>
              <div className="product-actions"><span className={product.stock > 0 ? "stock-status" : "stock-status sold-out"}>{product.stock > 0 ? `${product.stock} disponibles` : "Agotado"}</span><div className="quantity-control" aria-label={`Cantidad de ${product.title}`}><button onClick={() => changeQuantity(product.id, -1)} aria-label="Quitar uno" disabled={!(quantities[product.id] ?? 0)}>-</button><span>{quantities[product.id] ?? 0}</span><button onClick={() => changeQuantity(product.id, 1)} aria-label="Agregar uno" disabled={product.stock === 0 || (quantities[product.id] ?? 0) >= product.stock}>+</button></div></div>
            </article>
          ))}
        </div>
      </section>

      <section className="store-note" id="nosotros"><div className="note-symbol">◉</div><div><p className="eyebrow">DE NUESTRA TIENDA A TU CASA</p><h2>Primero elegís.<br/><em>Nosotros confirmamos.</em></h2></div><p className="note-copy">Enviá tu solicitud desde el catálogo. Revisamos existencias y te contactamos para confirmar el pedido, coordinar entrega y resolver cualquier duda.</p></section>
      <footer className="site-footer" id="contacto"><a className="wordmark footer-mark" href="#inicio"><span className="record-mark">S</span><span>SURCO<small>TIENDA DE MÚSICA</small></span></a><p>Discos, historias y nuevas escuchas.<br/>San Salvador, El Salvador.</p><div className="footer-contact"><a href="https://instagram.com/">Instagram ↗</a><a href="https://facebook.com/">Facebook ↗</a><Link href="/staff">Acceso del equipo ↗</Link></div><span className="copyright">© 2026 SURCO</span></footer>

      {message && <div className="notice" role="status"><span>{message}</span><button onClick={() => setMessage("")} aria-label="Cerrar aviso">×</button></div>}
      {isOrderOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsOrderOpen(false); }}>
        <section className="order-modal" role="dialog" aria-modal="true" aria-labelledby="order-title">
          <button className="modal-close" onClick={() => setIsOrderOpen(false)} aria-label="Cerrar">×</button>
          <p className="eyebrow dark-eyebrow">SOLICITUD DE PEDIDO</p><h2 id="order-title">Casi es <em>tuyo.</em></h2>
          <p className="modal-intro">Dejanos tus datos. Confirmaremos existencias, precio y entrega antes de cerrar la compra.</p>
          <div className="order-summary">{selectedProducts.map((product) => <div key={product.id}><span>{quantities[product.id]} × {product.title}</span><strong>${(product.price * quantities[product.id]).toFixed(2)}</strong></div>)}<div className="summary-total"><span>Total estimado</span><strong>${estimatedTotal.toFixed(2)}</strong></div></div>
          <form className="order-form" onSubmit={submitOrder}>
            <label>Nombre completo<input name="name" autoComplete="name" required maxLength={120} placeholder="Tu nombre"/></label>
            <div className="contact-fields"><label>Teléfono<input name="phone" type="tel" autoComplete="tel" maxLength={30} placeholder="0000-0000"/></label><label>Correo<input name="email" type="email" autoComplete="email" maxLength={180} placeholder="tu@correo.com"/></label></div>
            <p className="form-hint">Dejanos al menos un medio de contacto.</p>
            <label>Nota para la tienda <span className="optional">Opcional</span><textarea name="note" rows={2} maxLength={500} placeholder="¿Alguna preferencia o pregunta?"/></label>
            <button className="submit-order" type="submit" disabled={isSubmitting || !selectedProducts.length}>{isSubmitting ? "Enviando…" : "Enviar solicitud"}<span>→</span></button>
            <p className="privacy-hint">No se procesa ningún pago en este sitio. Usaremos tus datos solo para atender esta solicitud.</p>
          </form>
        </section>
      </div>}
    </main>
  );
}
