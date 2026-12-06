from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from pathlib import Path

OUT = Path(__file__).parent / "Resumen-ejecutivo-Surco.docx"
d = Document()
s = d.sections[0]
s.top_margin = Inches(.65); s.bottom_margin = Inches(.65); s.left_margin = Inches(.78); s.right_margin = Inches(.78)
for name in ["Normal", "Title", "Heading 1", "Heading 2"]:
    st=d.styles[name]; st.font.name="Times New Roman"; st._element.rPr.rFonts.set(qn("w:eastAsia"),"Times New Roman")
d.styles["Normal"].font.size=Pt(11); d.styles["Normal"].paragraph_format.space_after=Pt(4); d.styles["Normal"].paragraph_format.line_spacing=1.04
d.styles["Title"].font.size=Pt(22); d.styles["Title"].font.bold=True; d.styles["Title"].font.color.rgb=RGBColor(23,37,31); d.styles["Title"].paragraph_format.space_after=Pt(3)
d.styles["Heading 1"].font.size=Pt(13); d.styles["Heading 1"].font.bold=True; d.styles["Heading 1"].font.color.rgb=RGBColor(190,77,48); d.styles["Heading 1"].paragraph_format.space_before=Pt(8); d.styles["Heading 1"].paragraph_format.space_after=Pt(3); d.styles["Heading 1"].paragraph_format.keep_with_next=True

def shade(cell,color):
    pr=cell._tc.get_or_add_tcPr(); sh=OxmlElement("w:shd"); sh.set(qn("w:fill"),color); pr.append(sh)
def hyperlink(p,text,url):
    rid=p.part.relate_to(url,RT.HYPERLINK,is_external=True); h=OxmlElement("w:hyperlink"); h.set(qn("r:id"),rid); r=OxmlElement("w:r"); rp=OxmlElement("w:rPr"); c=OxmlElement("w:color"); c.set(qn("w:val"),"1F5F6B"); rp.append(c); u=OxmlElement("w:u"); u.set(qn("w:val"),"single"); rp.append(u); r.append(rp); t=OxmlElement("w:t"); t.text=text; r.append(t); h.append(r); p._p.append(h)

p=d.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER
r=p.add_run("LEADSPARK  /  RESUMEN EJECUTIVO"); r.bold=True; r.font.size=Pt(10); r.font.color.rgb=RGBColor(190,77,48)
p=d.add_paragraph(style="Title"); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run("Administración y captación de pedidos")
p=d.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=p.add_run("Caso académico: Surco, tienda de música  |  San Salvador, diciembre de 2026"); r.font.size=Pt(10); r.font.color.rgb=RGBColor(86,98,90)
p=d.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_after=Pt(6); p.add_run("Estudiante: ______________________________    Curso: ______________________________")

d.add_heading("La recomendación",level=1)
d.add_paragraph("Implementar una primera versión que reúna en un solo panel los pedidos que llegan desde el nuevo catálogo web, Instagram, Facebook y la tienda física. El cliente envía una solicitud sin crear cuenta ni pagar en línea; el personal confirma disponibilidad y entrega antes de cerrar el pedido.")

d.add_heading("El problema que resuelve",level=1)
d.add_paragraph("Surco recibe pedidos de forma manual y no cuenta con un registro digital común de clientes, productos, cantidades, montos, canal de origen y seguimiento. La información dispersa dificulta saber qué solicitudes faltan atender y quién debe continuarlas.")

d.add_heading("Cómo funciona la propuesta",level=1)
t=d.add_table(rows=0,cols=2); t.style="Table Grid"; t.autofit=False
rows=[
    ("Clientes", "Exploran vinilos, CD y accesorios; envían una solicitud con nombre y teléfono o correo."),
    ("Personal", "Consulta pedidos web y registra manualmente los recibidos por redes o en tienda; agrega notas y avanza estados."),
    ("Encargado", "Administra productos, precios, existencias y visibilidad del catálogo."),
    ("Inventario", "Se descuenta cuando el personal confirma el pedido; si cancela uno confirmado, se repone."),
]
for i,(a,b) in enumerate(rows):
    cells=t.add_row().cells; cells[0].width=Inches(1.35); cells[1].width=Inches(5.9)
    cells[0].text=a; cells[1].text=b
    for r in cells[0].paragraphs[0].runs: r.bold=True; r.font.color.rgb=RGBColor(190,77,48)
    if i%2==1:
        for c in cells: shade(c,"F2F0E9")
d.add_paragraph()

d.add_heading("Decisiones técnicas",level=1)
d.add_paragraph("Next.js, React y TypeScript para la tienda y el panel; Laravel para la API y reglas del negocio; SQLite para desarrollo local y PostgreSQL administrado para el despliegue. GitHub Actions verifica la compilación del frontend y la preparación del backend antes de permitir el despliegue opcional.")

d.add_heading("Seguridad, límites y siguientes pasos",level=1)
d.add_paragraph("Se recopilan solo datos de contacto necesarios para responder. El panel requiere autenticación; las operaciones se validan en el servidor, se limitan intentos de acceso y se protegen secretos fuera del repositorio. Antes de usar datos reales se deben definir el aviso de privacidad, la retención, el acceso a datos y un plan de respaldo y restauración. La normativa salvadoreña aplicable debe revisarse con asesoría local; esta propuesta no certifica cumplimiento legal.")
d.add_paragraph("Los planes gratuitos son adecuados para la demostración académica, no como garantía de continuidad o respaldo para una tienda real. La siguiente etapa requiere agregar pruebas automatizadas de pedidos, permisos e inventario, conectar el repositorio con el hosting y acordar responsables y costos del piloto.")

d.add_heading("Validación realizada",level=1)
d.add_paragraph("En la demostración local se verificaron solicitudes web, captura manual de redes, cambios de estado, filtros, búsqueda, alta de producto y sincronización de visibilidad entre el panel y el catálogo público. Se usaron datos ficticios.")

d.add_heading("Decisión solicitada",level=1)
d.add_paragraph("Aprobar el alcance del prototipo y un piloto controlado. Medir solicitudes registradas por canal, tiempo de primera respuesta, exactitud del inventario y pedidos que quedan sin seguimiento; definir metas después de levantar una línea base.")

p=d.add_paragraph(); p.paragraph_format.space_before=Pt(4); r=p.add_run("Referencias breves: "); r.bold=True
hyperlink(p,"Ley salvadoreña de datos personales, Decreto 144","https://www.asamblea.gob.sv/leyes-y-decretos/view/6054")
p.add_run("; ")
hyperlink(p,"reforma, Decreto 659","https://www.asamblea.gob.sv/leyes-y-decretos/view/7022")
p.add_run(". Planes gratuitos sujetos a límites y cambios del proveedor.")

footer=s.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=footer.add_run("LeadSpark  —  Resumen ejecutivo"); r.font.size=Pt(8); r.font.color.rgb=RGBColor(86,98,90)
d.save(OUT)
print(OUT)
