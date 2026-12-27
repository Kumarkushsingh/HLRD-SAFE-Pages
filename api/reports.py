"""Bounded, server-generated reports from immutable archived evidence."""
from functools import lru_cache
from io import BytesIO
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.graphics.shapes import Drawing, Rect, String, Line, Circle

INK=colors.HexColor("#173b37")
TEAL=colors.HexColor("#177b69")
MUTED=colors.HexColor("#46635e")
LIGHT=colors.HexColor("#e8f1ef")

def table(rows,widths):
    t=Table(rows,colWidths=widths,repeatRows=1,hAlign="LEFT")
    t.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),INK),("TEXTCOLOR",(0,0),(-1,0),colors.white),("FONTNAME",(0,0),(-1,0),"Helvetica-Bold"),("FONTSIZE",(0,0),(-1,-1),8),("VALIGN",(0,0),(-1,-1),"TOP"),("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,LIGHT]),("BOTTOMPADDING",(0,0),(-1,-1),7),("TOPPADDING",(0,0),(-1,-1),7)]))
    return t

def plot(rows):
    d=Drawing(490,106)
    for i,m in enumerate(("M0","M1","M2")):
        r=[x for x in rows if x["system"]==m]; n=len(r); good=sum(x["feasible"] for x in r); y=78-i*30
        d.add(String(0,y+4,m,fontName="Helvetica-Bold",fontSize=10,fillColor=INK))
        d.add(Rect(45,y,335,15,fillColor=LIGHT,strokeColor=None))
        if n and good:d.add(Rect(45,y,335*good/n,15,fillColor=TEAL,strokeColor=None))
        d.add(String(390,y+4,f"{good}/{n}" if n else "No cases",fontSize=9,fillColor=INK))
    return d

def network_plot(nodes, record):
    d=Drawing(490,240);points={n["id"]:(26+(n["lon"]-72.5)*62,20+(n["lat"]-16.5)*42) for n in nodes}
    for path in record["paths"]:
        for a,b in zip(path["nodes"],path["nodes"][1:]):
            x,y=points[a];u,v=points[b];d.add(Line(x,y,u,v,strokeColor=TEAL,strokeWidth=.7+min(3,path["tonnes"]/10)))
    for n in nodes:
        x,y=points[n["id"]];hub=n["id"] in record["hubs"]
        d.add(Circle(x,y,4.5 if hub else 2.8,fillColor=TEAL if hub else MUTED,strokeColor=None))
        d.add(String(x+5,y+5,n["name"],fontSize=7,fillColor=INK))
    return d

def render_report(rows, archive, digests, release, selection):
    buf=BytesIO()
    styles=getSampleStyleSheet()
    styles.add(ParagraphStyle(name="ReportTitle",fontName="Helvetica-Bold",fontSize=24,leading=28,textColor=INK,spaceAfter=12))
    styles.add(ParagraphStyle(name="ReportBody",fontSize=10,leading=14,textColor=MUTED,spaceAfter=8))
    h=lambda s:Paragraph(escape(s),styles["Heading2"])
    p=lambda s:Paragraph(escape(s),styles["ReportBody"])
    story=[Paragraph("HLRD-SAFE | Research evidence report",styles["ReportTitle"]),p("Kumar Kush Singh and Rony Mitra | Release "+release),p("Selection: "+selection+" | "+str(len(rows))+" archived campaign records."),p("ARCHIVED EVIDENCE ONLY. This report does not execute a solver, reproduce a live agent trace or certify a new solution."),h("Validated feasible outcomes"),plot(rows),p("Denominator: retained campaign runs in the selection. Empty groups are not zero-rate observations. Whole-system comparisons are descriptive; the operational access policies differ across scenarios."),h("Campaign evidence")]
    cells=[["Profile","Scenario","System","Validated","Objective","Solver","CVR / gap"]]
    for r in rows:
        cells.append([r["profile"],r["scenario"].replace("_"," "),r["system"],"Yes" if r["feasible"] else "No",f'{r["objective"]:,.2f}' if r["feasible"] else "-",r["solver"],"Not retained"])
    story.append(table(cells,[42,84,38,47,70,76,99]))
    story.extend([Spacer(1,12),h("Method and provenance"),p("Cost minimization: access-route costs plus inter-hub vehicle costs. The full formulation, structural checks, human approval and solution validation are defined in the pinned research release. Individual run records retain system, scenario, profile, stage status, run identifier and source line."),p("Campaign SHA-256: "+digests["campaign"]),p("Network SHA-256: "+digests["network"]),p("Studies SHA-256: "+digests["studies"]),p("Source: https://github.com/Kumarkushsingh/HLRD-SAFE-Research/releases/tag/"+release)])
    # This design is a separate, explicitly labeled archived network reference.
    story.extend([PageBreak(),h("Archived MH1 freight network reference"),p("Reconstructed relaxed-normal reference; not a new design or the strict standard-operation solution."),network_plot(archive["network"]["nodes"],archive["network"]["cases"][0]),p("Green circles denote open hubs; lines are saved inter-hub freight paths, not road/rail geometry."),h("Supporting sensitivity study (separate instance)"),table([["Demand (t)","Cost units","Native time (s)","Achieved gap (%)"]]+[[str(r["W"]),f'{r["total_cost"]:,.2f}',f'{r["native_runtime_seconds"]:.3f}',f'{r["achieved_gap_percent"]:.4f}'] for r in archive["studies"]["sensitivity"]],[85,125,125,121]),p("The five sensitivity records have fixed p=3, Ta=7 h and Th=11 h. Runtime and achieved solver gap belong to this supporting study, not to every campaign run.")])
    def footer(canvas,doc):
        canvas.saveState();canvas.setStrokeColor(LIGHT);canvas.line(42,38,A4[0]-42,38);canvas.setFont("Helvetica",8);canvas.setFillColor(MUTED);canvas.drawString(42,25,"HLRD-SAFE | Archived research evidence");canvas.drawRightString(A4[0]-42,25,str(doc.page));canvas.restoreState()
    SimpleDocTemplate(buf,pagesize=A4,rightMargin=42,leftMargin=42,topMargin=42,bottomMargin=50,title="HLRD-SAFE archived research report",author="HLRD-SAFE").build(story,onFirstPage=footer,onLaterPages=footer)
    return buf.getvalue()
