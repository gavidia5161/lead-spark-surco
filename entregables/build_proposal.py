from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from pathlib import Path

OUT = Path(__file__).parent / "Propuesta-tecnica-Surco.docx"
doc = Document()
section = doc.sections[0]
section.top_margin = Inches(.72)
section.bottom_margin = Inches(.72)
section.left_margin = Inches(.82)
section.right_margin = Inches(.82)

styles = doc.styles
for name in ["Normal", "Title", "Subtitle", "Heading 1", "Heading 2", "Heading 3"]:
    styles[name].font.name = "Times New Roman"
    styles[name]._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
styles["Normal"].font.size = Pt(10.5)
styles["Normal"].paragraph_format.line_spacing = 1.08
styles["Normal"].paragraph_format.space_after = Pt(5)
styles["Title"].font.size = Pt(24)
styles["Title"].font.bold = True
styles["Title"].font.color.rgb = RGBColor(23, 37, 31)
styles["Title"].paragraph_format.space_after = Pt(10)
styles["Heading 1"].font.size = Pt(16)
styles["Heading 1"].font.bold = True
styles["Heading 1"].font.color.rgb = RGBColor(23, 37, 31)
styles["Heading 1"].paragraph_format.space_before = Pt(13)
styles["Heading 1"].paragraph_format.space_after = Pt(5)
styles["Heading 1"].paragraph_format.keep_with_next = True
styles["Heading 2"].font.size = Pt(12.5)
styles["Heading 2"].font.bold = True
styles["Heading 2"].font.color.rgb = RGBColor(190, 77, 48)
styles["Heading 2"].paragraph_format.space_before = Pt(8)
styles["Heading 2"].paragraph_format.space_after = Pt(3)
styles["Heading 2"].paragraph_format.keep_with_next = True

def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tcPr.append(shd)

def set_cell_text(cell, text, bold=False, color=None, size=9):
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(1)
    run = p.add_run(text)
    run.bold = bold
    run.font.name = "Times New Roman"
    run.font.size = Pt(size)
    if color:
        run.font.color.rgb = RGBColor(*color)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER

def table(headers, rows, widths=None):
    t = doc.add_table(rows=1, cols=len(headers))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.style = "Table Grid"
    t.autofit = False
    for i, h in enumerate(headers):
        set_cell_text(t.rows[0].cells[i], h, True, (255,255,255), 9)
        shade(t.rows[0].cells[i], "17351F")
    for row_index, row in enumerate(rows):
        cells = t.add_row().cells
        for i, value in enumerate(row):
            set_cell_text(cells[i], value, i == 0, size=8.7)
            if row_index % 2 == 1:
                shade(cells[i], "F2F0E9")
    if widths:
        for row in t.rows:
            for i, width in enumerate(widths):
                row.cells[i].width = Inches(width)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)
    return t

def para(text="", boldlead=None):
    p = doc.add_paragraph()
    if boldlead and text.startswith(boldlead):
        p.add_run(boldlead).bold = True
        p.add_run(text[len(boldlead):])
    else:
        p.add_run(text)
    return p

def bullet(text):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after = Pt(2)
    p.add_run(text)
    return p

def link(paragraph, text, url):
    part = paragraph.part
    rid = part.relate_to(url, RT.HYPERLINK, is_external=True)
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("r:id"), rid)
    run = OxmlElement("w:r")
    rPr = OxmlElement("w:rPr")
    color = OxmlElement("w:color"); color.set(qn("w:val"), "1F5F6B"); rPr.append(color)
    under = OxmlElement("w:u"); under.set(qn("w:val"), "single"); rPr.append(under)
    run.append(rPr)
    textnode = OxmlElement("w:t"); textnode.text = text; run.append(textnode)
    hyperlink.append(run); paragraph._p.append(hyperlink)

# Cover
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(78)
r = p.add_run("LEADSPARK  /  PROPUESTA TÉCNICA")
r.bold = True; r.font.name = "Times New Roman"; r.font.size = Pt(11); r.font.color.rgb = RGBColor(190,77,48)
p = doc.add_paragraph(style="Title")
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(22)
p.add_run("Sistema de administración\ny captación de pedidos")
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(12)
r=p.add_run("Caso académico: Surco, tienda de música")
r.font.size=Pt(15); r.font.color.rgb=RGBColor(71,78,71)
p=doc.add_paragraph()
p.alignment=WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before=Pt(115)
p.add_run("Propuesta elaborada por el equipo de desarrollo de LeadSpark\n")
p.add_run("Curso: ______________________________\n")
p.add_run("Estudiante: __________________________")
p=doc.add_paragraph()
p.alignment=WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before=Pt(32)
p.add_run("San Salvador, El Salvador  —  5 de diciembre de 2026")
doc.add_page_break()

doc.add_heading("1. Recomendación ejecutiva", level=1)
para("Se recomienda implementar una primera versión de Surco que reúna en un solo panel las solicitudes que hoy llegan por catálogo web, Instagram, Facebook y atención presencial. El cliente explora el catálogo y envía una solicitud sin crear cuenta ni pagar en línea; el personal la revisa, contacta al cliente y registra el avance hasta su entrega o cancelación.")
para("La propuesta responde al problema operativo central: los pedidos se reciben manualmente y no existe una base digital para consultar clientes, productos, cantidades, montos y seguimiento. El sistema deja un registro identificable por pedido y conserva el canal de origen, lo que permite dar continuidad y revisar el inventario desde un solo lugar.")
para("Para el prototipo académico se propone Next.js y TypeScript para la tienda y el panel, Laravel para las reglas de negocio y una base PostgreSQL administrada para el despliegue; SQLite se conserva para desarrollo local. Los servicios gratuitos sirven para demostración y validación de la tarea, con límites que impiden presentarlos como infraestructura de producción confiable.")
para("Decisión solicitada al equipo directivo simulado: aprobar el alcance acotado de la primera versión y autorizar una prueba piloto con datos ficticios, seguida de una revisión de privacidad, respaldos y costos antes de registrar datos reales.")

doc.add_heading("2. Contexto del caso y problema", level=1)
para("LeadSpark se asume como el equipo proveedor que presenta la solución. Surco es un escenario académico: una tienda física que vende vinilos, CD y accesorios de música. Actualmente recibe pedidos por redes sociales y en la tienda, pero los administra manualmente, sin un catálogo digital conectado ni un repositorio común de clientes y solicitudes.")
para("La falta de un registro central dificulta responder preguntas cotidianas: qué pidió cada persona, por cuál canal llegó, quién está dando seguimiento, si hay existencias y en qué estado está el encargo. El catálogo web se plantea como un canal nuevo y la base de pedidos como el punto de unión con las solicitudes que el personal transcribe desde redes o registra en tienda.")
para("No se cuenta con mediciones del volumen actual, tiempos de respuesta, pedidos duplicados ni ventas perdidas. Por eso no se atribuyen porcentajes de mejora: se propone recopilar una línea base durante el piloto y medir resultados con el personal.")

doc.add_heading("3. Stakeholders y necesidades", level=1)
table(["Stakeholder", "Necesidad", "Respuesta de la propuesta"], [
    ["Clientes y prospectos", "Ver productos, precio y existencias indicativas; pedir sin fricción y recibir confirmación humana.", "Catálogo público y formulario breve; no exige cuenta ni pago en línea."],
    ["Personal de tienda", "Registrar pedidos de web, redes y mostrador; consultar contactos, agregar notas y actualizar estados.", "Panel interno con captura manual, búsqueda, filtros y seguimiento por pedido."],
    ["Encargado o gerente", "Mantener catálogo e inventario y conocer el estado de solicitudes.", "Administración de productos, precio, existencias, visibilidad y pedidos."],
    ["LeadSpark / equipo técnico", "Entregar una solución mantenible, segura y de bajo costo para validar el proceso.", "Separación frontend/API/base, controles mínimos y automatización CI/CD."],
])

doc.add_heading("4. Solución y alcance", level=1)
doc.add_heading("Recorrido del cliente y del personal", level=2)
table(["Paso", "Acción"], [
    ["1. Explorar", "El visitante consulta productos activos, formatos, precios y existencias publicadas."],
    ["2. Solicitar", "Selecciona productos y cantidades; proporciona nombre y al menos un medio de contacto (teléfono o correo). Puede incluir una nota."],
    ["3. Registrar", "La API valida la solicitud, genera un número y guarda cliente, canal, renglones y precio al momento de solicitar."],
    ["4. Atender", "El personal consulta la bandeja; para Instagram, Facebook o tienda registra el mismo tipo de pedido manualmente."],
    ["5. Confirmar y cerrar", "El personal contacta al cliente, confirma disponibilidad, actualiza el estado y deja notas. El inventario se descuenta al confirmar; una cancelación posterior repone existencias según el flujo implementado."],
])
doc.add_heading("Incluido en la primera versión", level=2)
for item in [
    "Catálogo público de vinilos, CD y accesorios con filtro por formato.",
    "Solicitud de pedido sin cuenta de cliente y sin cobro en línea.",
    "Panel de personal con acceso protegido, búsqueda, filtros, notas, estados y registro manual por canal.",
    "Administración de productos, precio, stock y visibilidad en el catálogo público.",
    "Historial de estado, número de pedido y conservación del precio solicitado.",
]: bullet(item)
doc.add_heading("Fuera de alcance", level=2)
para("Pagos con tarjeta o billetera, cuentas de clientes, favoritos, mensajería automática, integración directa con las API de Meta, despacho/logística automatizados, facturación y reportes financieros. Los pedidos de redes se registran manualmente por un empleado; el sistema no lee mensajes ni publica en esas plataformas.")

doc.add_heading("5. Diseño técnico y justificación", level=1)
table(["Componente", "Elección", "Razón"], [
    ["Tienda y panel", "Next.js, React y TypeScript", "Una aplicación web ofrece catálogo público y panel interno; TypeScript ayuda a detectar errores de forma antes de publicar."],
    ["API y reglas", "Laravel / PHP", "Centraliza validación, permisos, estados, existencias y persistencia; ofrece rutas separadas para clientes y personal."],
    ["Base de datos", "SQLite local; PostgreSQL administrado al desplegar", "SQLite facilita instalar y revisar localmente; PostgreSQL es adecuado para datos relacionales compartidos por varios usuarios."],
    ["Autenticación interna", "Laravel Sanctum con token guardado en cookie HttpOnly por el servidor Next.js", "El navegador no necesita leer el token; se limita el acceso a funciones de gestión."],
    ["CI/CD", "GitHub Actions", "Automatiza validaciones en pull requests y en cambios a main; el despliegue se habilita solo con variables y secretos configurados."],
])
para("La aplicación organiza clientes, productos, pedidos, renglones de pedido, notas e historial de estados. Un pedido puede tener fuente web, Instagram, Facebook o tienda. Una solicitud web no equivale todavía a una venta confirmada; el personal la revisa antes de comprometer existencias y entrega.")
para("El diseño mantiene separadas la interfaz, la API y la base de datos. La tienda consulta el catálogo público; las acciones administrativas pasan por rutas internas autenticadas. Para el entorno propuesto, el frontend y la API se desplegarían como servicios web y PostgreSQL se alojaría en un proveedor administrado.")

doc.add_heading("6. Seguridad y privacidad", level=1)
para("El sistema trata datos personales de contacto. La propuesta aplica minimización y finalidad: pedir únicamente nombre, teléfono o correo y una nota opcional para atender la solicitud; no recopilar información de tarjetas ni usar estos datos para campañas ajenas a la atención del pedido. El formulario debe explicar quién usa los datos y para qué.")
table(["Riesgo", "Control propuesto"], [
    ["Acceso a pedidos y datos de clientes", "Autenticación para personal, token fuera del JavaScript del navegador en cookie HttpOnly/SameSite y autorización de las operaciones administrativas."],
    ["Abuso del formulario o intentos de acceso", "Validación del lado servidor, límites de solicitudes en login y creación pública de pedidos, mensajes de error sobrios."],
    ["Robo o exposición en tránsito", "HTTPS en despliegue; cookies Secure en producción; CORS restringido al dominio de la tienda; revisión de encabezados de origen en escrituras."],
    ["Exposición de claves", "No guardar secretos en Git; utilizar variables protegidas de GitHub y variables privadas del proveedor; acceso mínimo a quien despliega."],
    ["Pérdida de pedidos", "Base administrada y procedimiento documentado de exportación/copia y restauración. Verificar respaldo antes de piloto con datos reales."],
    ["Retención excesiva o uso secundario", "Definir plazo de conservación, atender solicitudes de acceso/corrección/eliminación y limitar el acceso del personal. Revisar el aviso y proceso con asesoría local."],
])
p=doc.add_paragraph()
p.add_run("El Salvador emitió la ")
link(p,"Ley para la Protección de Datos Personales mediante Decreto Legislativo 144 (2024)", "https://www.asamblea.gob.sv/leyes-y-decretos/view/6054")
p.add_run(" y publicó ")
link(p,"reformas por Decreto Legislativo 659 en septiembre de 2026", "https://www.asamblea.gob.sv/leyes-y-decretos/view/7022")
p.add_run(". Esta propuesta incorpora controles técnicos básicos, pero no certifica cumplimiento legal: antes de operar con datos reales se deben revisar el texto vigente, avisos, finalidades, retención, derechos de las personas y responsabilidades con proveedores.")

doc.add_heading("7. CI/CD con GitHub Actions", level=1)
para("El repositorio incluye un flujo en .github/workflows/ci.yml que se ejecuta en pull requests hacia main y en pushes a main. La rama principal es la vía de integración: el despliegue queda condicionado a que los trabajos de frontend y backend pasen.")
table(["Etapa", "Verificaciones / acción", "Resultado"], [
    ["Frontend", "Instala desde lockfile (npm ci), ejecuta ESLint y genera build de producción.", "Detecta problemas de estilo y compilación antes de integrar."],
    ["Backend", "Valida Composer, instala dependencias, crea SQLite temporal, ejecuta migraciones y seeders y lista rutas.", "Comprueba que la API se prepara y que el esquema puede crearse en CI."],
    ["Despliegue", "En push a main, tras los dos trabajos, puede llamar hooks de despliegue si RENDER_DEPLOY_ENABLED=true y están los secretos de frontend y API.", "La publicación permanece apagada hasta conectar servicios y secretos."],
])
para("La automatización actual no ejecuta todavía una suite de pruebas unitarias o de integración ni está conectada a una cuenta real de hosting. Se recomienda agregarlas como requisito antes de un piloto con clientes y proteger main para requerir CI exitoso. La migración de producción debe ejecutarse con un procedimiento explícito y respaldo previo; no se deben incluir credenciales de base ni tokens en el código.")
p=doc.add_paragraph()
p.add_run("El alojamiento gratuito se limita a demostración. ")
link(p,"Render documenta suspensión por inactividad, almacenamiento efímero y vencimiento a 30 días de su PostgreSQL gratuito", "https://render.com/docs/free")
p.add_run(". ")
link(p,"Supabase documenta su cuota gratuita de PostgreSQL, pausa por inactividad y ausencia de respaldos automáticos en ese plan", "https://supabase.com/docs/guides/platform/billing-on-supabase")
p.add_run(". Por ello, el escenario académico puede probar la arquitectura, pero una tienda que dependa de sus pedidos requiere valorar servicios pagados, respaldos y recuperación.")

doc.add_heading("8. Implementación, medición y riesgos", level=1)
table(["Fase", "Trabajo", "Condición para avanzar"], [
    ["1. Prototipo académico", "Revisar catálogo, solicitud, panel, captura manual, cambios de estado, filtros y actualización de visibilidad; usar datos ficticios.", "Flujos principales demostrables y cambios visibles entre panel y catálogo."],
    ["2. Preparación del piloto", "Conectar repo remoto y CI, agregar pruebas de API/flujo, configurar dominios/HTTPS, base PostgreSQL y secretos; revisar aviso, roles, respaldo y restauración.", "Revisión de seguridad/privacidad y recuperación completadas."],
    ["3. Piloto operativo", "Capacitar a personal, probar con un grupo limitado, medir operación y definir soporte y costos.", "La gerencia aprueba continuidad con base en resultados y límites del servicio."],
])
table(["Indicador", "Cómo medirlo en el piloto"], [
    ["Cobertura de registro", "Solicitudes recibidas por canal comparadas con pedidos almacenados, revisadas periódicamente."],
    ["Tiempo de primera respuesta", "Tiempo entre creación del pedido y primer cambio a En seguimiento; comparar por canal."],
    ["Calidad del inventario", "Diferencias entre existencias registradas y conteo físico para productos pedidos."],
    ["Continuidad del seguimiento", "Pedidos sin nota/actualización durante el periodo acordado por el negocio."],
])
para("No se fijan objetivos numéricos sin una línea base. Riesgos principales: personal que continúe gestionando pedidos solo por mensajes, disponibilidad limitada del plan gratuito, uso de existencias desactualizadas, pérdida de acceso por mala gestión de credenciales y requisitos legales o comerciales no levantados. La mitigación combina capacitación, un responsable por pedido, validación manual previa a confirmar y una decisión de hosting antes de usar datos reales.")

doc.add_heading("9. Cierre y decisión solicitada", level=1)
para("Surco necesita ordenar la entrada y atención de pedidos más que automatizar una venta completa. La primera versión propone un catálogo nuevo conectado con una bandeja única de trabajo. Conserva el control humano de disponibilidad y entrega, reduce la dispersión y crea una base que puede crecer cuando el negocio valide el proceso.")
para("Se solicita aprobar el alcance del prototipo y autorizar una siguiente etapa de validación. Antes de producción, LeadSpark y Surco deberán acordar presupuesto de hosting, responsables, conservación de datos, respaldos, soporte, criterios de aceptación y cumplimiento normativo aplicable.")

doc.add_heading("Referencias", level=1)
refs = [
    ("Render, Deploy for Free: límites de instancias y PostgreSQL gratuitos.", "https://render.com/docs/free"),
    ("Supabase, Billing and Usage: cuotas y condiciones del plan Free.", "https://supabase.com/docs/guides/platform/billing-on-supabase"),
    ("Supabase, Free Project Pausing.", "https://supabase.com/docs/guides/platform/free-project-pausing"),
    ("GitHub Docs, GitHub Actions billing.", "https://docs.github.com/en/billing/concepts/product-billing/github-actions"),
    ("Asamblea Legislativa de El Salvador, Decreto Legislativo 144, Ley para la Protección de Datos Personales.", "https://www.asamblea.gob.sv/leyes-y-decretos/view/6054"),
    ("Asamblea Legislativa de El Salvador, Decreto Legislativo 659, reformas a la Ley para la Protección de Datos Personales.", "https://www.asamblea.gob.sv/leyes-y-decretos/view/7022"),
]
for title, url in refs:
    p=doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after=Pt(3)
    link(p, title, url)
p=doc.add_paragraph()
p.paragraph_format.space_before=Pt(6)
r=p.add_run("Nota de alcance: "); r.bold=True
p.add_run("Propuesta académica basada en un prototipo funcional y un escenario simulado. Los datos del catálogo y los pedidos de demostración son ficticios. Los planes gratuitos y la normativa deben revisarse de nuevo antes de una implementación real.")

# Header/footer with page number
header = section.header.paragraphs[0]
header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
r=header.add_run("LEADSPARK  /  SURCO")
r.font.name="Times New Roman"; r.font.size=Pt(8); r.font.color.rgb=RGBColor(94,103,94)
footer=section.footer.paragraphs[0]
footer.alignment=WD_ALIGN_PARAGRAPH.CENTER
r=footer.add_run("Propuesta técnica  —  ")
r.font.name="Times New Roman"; r.font.size=Pt(8)
fld=OxmlElement("w:fldSimple"); fld.set(qn("w:instr"),"PAGE"); footer._p.append(fld)

doc.save(OUT)
print(OUT)
