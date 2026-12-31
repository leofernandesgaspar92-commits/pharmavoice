# Erzeugt die deutschen Aufnahmen (audio/de/*.mp3) aus der Lautschrift der App.
# Stimme: Piper "de_DE-thorsten-medium" (Datensatz Thorsten-Voice, CC0). Piper selbst wird nur hier als Werkzeug benutzt,
# nicht in die App eingebaut. Aufruf (im Ordner mit th.onnx + th.onnx.json, piper-tts installiert):
#   python build-voice.py <zielordner>     danach nach www/audio/de und audio/de kopieren
import re,wave,subprocess,os,sys,unicodedata,json
import numpy as np
from piper import PiperVoice
v=PiperVoice.load('th.onnx'); sr=v.config.sample_rate
src=open('/home/user/pharmavoice/www/index.html',encoding='utf8').read()
a=src.index('const MEDS')
meds=re.findall(r'name:"([^"]+)",\s*phonetic:"/([^"]*)/"',src[a:])
VOW='aeiouyɑɛɪɔʊøœʏəɐ'
def fix(ipa):
    out=[]
    for syl in ipa.split('·'):
        for mark in 'ˈˌ':
            if mark in syl:
                syl=syl.replace(mark,''); i=next((k for k,c in enumerate(syl) if c in VOW),0); syl=syl[:i]+mark+syl[i:]
        out.append(syl)
    return ''.join(out)
def slug(n):
    n=n.lower().replace('ä','ae').replace('ö','oe').replace('ü','ue').replace('ß','ss')
    n=unicodedata.normalize('NFD',n).encode('ascii','ignore').decode()
    return re.sub(r'[^a-z0-9]+','-',n).strip('-')
out=sys.argv[1]; os.makedirs(out,exist_ok=True); seen={}; rep=[]
for n,ipa in meds:
    s=slug(n); assert s and s not in seen,(n,s); seen[s]=n
    ph=fix(ipa); audio=np.asarray(v.phoneme_ids_to_audio(v.phonemes_to_ids(list(ph)))).reshape(-1).astype(np.float32)
    if np.abs(audio).max()>1.5: audio/=32768.0
    audio=audio/max(1e-6,np.abs(audio).max())*0.89
    a2=np.concatenate([np.zeros(int(sr*0.08),np.float32),audio,np.zeros(int(sr*0.12),np.float32)])
    w=wave.open('tmp.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((a2*32767).astype(np.int16).tobytes()); w.close()
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i','tmp.wav','-ac','1','-b:a','32k',f'{out}/{s}.mp3'],check=True)
    rep.append((len(audio)/sr,n,ph))
os.remove('tmp.wav'); rep.sort()
print(len(rep),'dateien; kürzeste',rep[:3],'längste',rep[-3:])
