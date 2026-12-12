"""Use packaged rasterizer with Word's existing PDF when bundled LO is absent on Windows."""
from pathlib import Path
import importlib.util,shutil
R=Path(__file__).parent
skill=Path('C:/Users/crist/.codex/plugins/cache/openai-primary-runtime/documents/26.1119.11507/skills/documents/render_docx.py')
spec=importlib.util.spec_from_file_location('packaged_docx_renderer',skill)
renderer=importlib.util.module_from_spec(spec);spec.loader.exec_module(renderer)
pdf=R/'docx_qa/Informe_Calidad_Hilanderia_2026.pdf'
assert pdf.exists()
def existing_pdf(input_path,user_profile,convert_tmp_dir,stem,verbose=False):
    dest=Path(convert_tmp_dir)/(stem+'.pdf');shutil.copyfile(pdf,dest)
    return str(dest),'Word PDF export used; packaged LibreOffice absent on Windows'
renderer.convert_to_pdf=existing_pdf
pages=renderer.rasterize(str(R/'Informe_Calidad_Hilanderia_2026.docx'),str(R/'docx_qa'),145,False,False)
print('\n'.join(pages))
