from pathlib import Path
import importlib.util,shutil,json
from pypdf import PdfReader
from PIL import Image,ImageDraw
P=Path(__file__).parent
name='Informe_Mesa_Test_Tendencias_y_Seguimiento'
pdf=P/(name+'_qa2.pdf')
skill=Path('C:/Users/crist/.codex/plugins/cache/openai-primary-runtime/documents/26.1119.11507/skills/documents/render_docx.py')
spec=importlib.util.spec_from_file_location('renderer',skill);renderer=importlib.util.module_from_spec(spec);spec.loader.exec_module(renderer)
def convert(input_path,user_profile,convert_tmp_dir,stem,verbose=False):
 dest=Path(convert_tmp_dir)/(stem+'.pdf');shutil.copyfile(pdf,dest);return str(dest),'Word PDF export'
renderer.convert_to_pdf=convert
pages=renderer.rasterize(str(P/(name+'.docx')),str(P/'informe-docx-qa2'),95,False,False)
for start in range(0,len(pages),4):
 sheet=Image.new('RGB',(1400,1040),'#cccccc')
 for j,path in enumerate(pages[start:start+4]):
  im=Image.open(path).convert('RGB');im.thumbnail((690,488));sheet.paste(im,((j%2)*700,(j//2)*520+22));ImageDraw.Draw(sheet).text(((j%2)*700+10,(j//2)*520+4),f'Página {start+j+1}',fill='black')
 sheet.save(P/f'informe-final-{start+1}.png')
reader=PdfReader(pdf)
print('Páginas',len(reader.pages))
for i,p in enumerate(reader.pages):
 text=p.extract_text();print(i+1,len(text),text[:110].replace('\n',' '))
assert '-1,462' in reader.pages[0].extract_text(),'Signo negativo faltante'
