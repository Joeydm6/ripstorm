# Fails when anything from private/ would leave this machine: tracked files under private/,
# or a friend's name or gift code in any tracked file or anywhere in the git history.
# Runs as the pre-push hook. Install once: python3 tools/check_private.py --install
import json,os,re,subprocess,sys
root=subprocess.check_output(['git','rev-parse','--show-toplevel'],text=True).strip();os.chdir(root)
if '--install' in sys.argv:
    open('.git/hooks/pre-push','w',newline='\n').write('#!/bin/sh\nexec python3 tools/check_private.py\n');print('pre-push hook installed');sys.exit()
git=lambda *a:subprocess.run(['git',*a],capture_output=True,text=True,encoding='utf-8',errors='replace').stdout
bad=[]
if git('ls-files','private').strip() or git('log','--all','--format=%H','--','private').strip(): bad.append('private/ is tracked or in the history')
P='private/codes.json'
if not os.path.exists(P): print('private/codes.json missing, cannot check names');sys.exit(1)
C=json.load(open(P));secret=[n for n in C if n!='Joey']+list(C.values())
for i,s in enumerate(secret):
    rx=r'\b'+re.escape(s)+r'\b';label=f'secret #{i+1}'
    if git('grep','-I','-l','-P',rx).strip(): bad.append(label+' in a tracked file')
    elif git('log','--all','--format=%H','-1','-G',rx).strip(): bad.append(label+' in the git history')
if bad: print('BLOCKED:\n  '+'\n  '.join(bad));sys.exit(1)
print(f'private check ok ({len(secret)} secrets, files and history)')
