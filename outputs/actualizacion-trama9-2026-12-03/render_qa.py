from pathlib import Path
import importlib.util,shutil
R=Path(__file__).parent
skill=Path('C:/Users/crist/.codex/plugins/cache/openai-primary-runtime/documents/26.1201.11735/skills/documents/render_docx.py')
spec=importlib.util.spec_from_file_location('packaged_renderer',skill);renderer=importlib.util.module_from_spec(spec);spec.loader.exec_module(renderer)
pdf=R/'qa/Informe_Desempeno_Trama_9_Actualizado_2026-12-03.pdf'
def existing_pdf(input_path,user_profile,convert_tmp_dir,stem,verbose=False):
 target=Path(convert_tmp_dir)/(stem+'.pdf');shutil.copyfile(pdf,target)
 return str(target),'PDF exportado con Word para suplir LibreOffice ausente en runtime Windows'
renderer.convert_to_pdf=existing_pdf
for f in renderer.rasterize(str(R/'Informe_Desempeno_Trama_9_Actualizado_2026-12-03.docx'),str(R/'qa'),145,False,False):print(f)
