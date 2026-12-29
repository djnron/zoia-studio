from pathlib import Path
p=Path(__file__).resolve().parent
read=lambda f:(p/f).read_text()
html=read('src/index.html').replace('/*STYLE*/',read('src/style.css')).replace('/*LICENSE*/',read('NOTICE'))
scripts='\n'.join('<script>\n'+read('src/'+f+'.js')+'\n</script>' for f in ['vendor','init','engine','examples','sim','agent','map','audio','lessons','learn','ui'])
(p/'ZOIA-Studio.html').write_text(html.replace('<!--LOAD-->',scripts))
