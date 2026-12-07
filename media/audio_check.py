"""Check voice takes: the sounds actually spoken (IPA) and how much they sound like Gunnar.
Used by media/say.mjs to pick the best take.

Setup (once, outside the repo; ~2 GB with the models):
  python -m venv %LOCALAPPDATA%/retroarkivet/audio-venv
  %LOCALAPPDATA%/retroarkivet/audio-venv/Scripts/python -m pip install torch torchaudio --index-url https://download.pytorch.org/whl/cpu
  %LOCALAPPDATA%/retroarkivet/audio-venv/Scripts/python -m pip install transformers numpy soundfile speechbrain==1.1.2
Usage: <venv python> media/audio_check.py --refs ref1.mp3,ref2.mp3 take1.mp3 [take2.mp3 ...]
Prints one JSON object {take: {"ipa": "p h o n e m e s", "voice": 0.93, "voiceEnd": 0.86}}.
  ipa       wav2vec2 phoneme recognizer; "|" marks a pause of about 0.3 s.
  voice     speaker similarity (ECAPA, cosine) of the whole take to the average of the refs.
            Gunnar's own clips score about 0.84-0.96.
  voiceEnd  the same for the last 5 s, where the voice sometimes drifts. Good takes ~0.85+.
Needs ffmpeg on PATH."""
import json, os, subprocess, sys, tempfile, warnings

warnings.filterwarnings("ignore")
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
import numpy as np, torch
from huggingface_hub import hf_hub_download
from transformers import Wav2Vec2FeatureExtractor, Wav2Vec2ForCTC
from transformers.utils import logging

logging.set_verbosity_error()
SR = 16000


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


# Phonemes
M = "facebook/wav2vec2-xlsr-53-espeak-cv-ft"
fe = Wav2Vec2FeatureExtractor.from_pretrained(M)
pmodel = Wav2Vec2ForCTC.from_pretrained(M).eval()
vocab = {i: t for t, i in json.load(open(hf_hub_download(M, "vocab.json"), encoding="utf-8")).items()}
blank = pmodel.config.pad_token_id


def phonemes(x):
    with torch.no_grad():
        ids = pmodel(fe(x, sampling_rate=SR, return_tensors="pt").input_values).logits.argmax(-1)[0].tolist()
    out, prev, gap = [], None, 0
    for i in ids:
        if i == blank:
            gap += 1
            if gap == 15 and out and out[-1] != "|":
                out.append("|")
            if gap > 1:
                prev = None
            continue
        gap = 0
        if i != prev:
            out.append(vocab.get(i, "?"))
        prev = i
    return " ".join(out)


# Speaker similarity
from speechbrain.inference.speaker import EncoderClassifier
from speechbrain.utils.fetching import LocalStrategy

enc = EncoderClassifier.from_hparams("speechbrain/spkrec-ecapa-voxceleb", savedir=os.path.join(tempfile.gettempdir(), "retroarkivet-ecapa"), local_strategy=LocalStrategy.COPY)


def emb(x):
    with torch.no_grad():
        e = enc.encode_batch(torch.from_numpy(x).unsqueeze(0)).squeeze().numpy()
    return e / np.linalg.norm(e)


args = sys.argv[1:]
refs = []
if args and args[0] == "--refs":
    refs, args = args[1].split(","), args[2:]
centre = None
if refs:
    centre = np.mean([emb(load(r)) for r in refs], axis=0)
    centre /= np.linalg.norm(centre)

result = {}
for f in args:
    x = load(f)
    r = {"ipa": phonemes(x)}
    if centre is not None:
        r["voice"] = round(float(emb(x) @ centre), 3)
        r["voiceEnd"] = round(float(emb(x[-5 * SR:]) @ centre), 3)
    result[f] = r

sys.stdout.reconfigure(encoding="utf-8")
print(json.dumps(result, ensure_ascii=False))
