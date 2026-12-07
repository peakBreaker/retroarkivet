# Gunnar's voice lines (how we make them)

Agreed with the owner in December 2026 after several rounds of listening. The aim is many reels
(two unique reels a day across TikTok, Instagram, Facebook and YouTube Shorts), so the tool picks
good takes by itself and a person only listens to the winner.

## What the owner wants to hear
- **Gunnar's own voice, the same in every reel.** His playful, smiling "coffee chat" style.
- **Right Norwegian.** "sko", not "sjo"; "kanoen" (ka-nu-en), not "kanon" or "kano en".
- **Not hurried.** Calm pace, small pauses, every word clear.
- **The ending, every time:** "Se hele episoden gratis på retroarkivet punktum enn o" (the letters N O,
  not English "no"). For a show page: "Se alle episodene gratis på retroarkivet punktum enn o".
- **No odd stress.** Respelled words ("skoo", "kanoén") made him stretch or split them. Never respell
  ordinary words.

## What we tried and dropped
- Gunnar's clip only: his voice, but "sjo" and "kanon" most of the time.
- A Norwegian guide voice as the main reference: right words, but "a different person" (owner).
- Respellings: odd stress (see above).
- Whisper as the judge: it hears "kanonen" and "Dahl" even when he says it right.

## The method (`media/say.mjs`)
1. **Voice references:** up to five of Gunnar's own clips: `media/host/voice-reference.mp3`,
   `voice-example.mp3` and `voice-ref-*.mp3`. The `voice-ref-*` files are approved takes, and they
   also carry correct pronunciations ("sko", "kanoen", "punktum enn o") into new takes. When the owner
   approves a take with a word that was hard, it can become a `voice-ref-*` (max five in all).
2. **Pronunciation guide:** ElevenLabs reads the same line in Norwegian. It goes in as one extra
   reference, and the prompt says to use it for pronunciation only, never for voice or pace.
   Four or five Gunnar clips plus the guide keeps his voice (0.89–0.94 on the voice check, the same range
   as his own recordings).
3. **Style:** `media/host/voice-style.md`, which includes the calm pace.
4. **Six takes**, each judged automatically:
   - *Words* (Whisper): at most 2 wrong. More usually means he copied wording from a reference clip,
     which happens when a new line is close to one of them. Whisper's own habits are listed in
     `media/host/pronunciation.json` ("whisper").
   - *Sounds* (`media/audio_check.py`, phoneme recognizer): tricky words must have the right sounds
     (`pronunciation.json` "check").
   - *Voice*: the whole take and its last 5 s must sound like Gunnar. The voice sometimes drifts at the
     end, as in a take the owner rejected.
   - *Length*: at most 15 s (the H3 limit), after cutting silence before the first word and at most
     4% speed-up.
5. The calmest take that passes is saved as `media/out/<name>.mp3`. **A person listens before it is
   used.**

## Writing lines for this voice
- About **20 words including the ending** (about 15 s at his pace). Hook question, one funny detail,
  "..." for the pause, punchline, ending. Leave out years and extra detail.
  Example (approved): "Husker du da Brødrene Dal døpte kanoen sin Elvegris? Jeg prøvde det samme i
  Akerselva. ... Det gikk mindre bra. Se hele episoden gratis på retroarkivet.no."
- Normal spelling. Numbers as words.
- If a word fails the sound check in every take: run again, then reword the line around it. Then add
  the word to `pronunciation.json` "check" (listen to a good and a bad take, run `audio_check.py` on
  both, and write a pattern that tells them apart).

## Twice a day: the weekly batch
1. Write 14 lines (one per reel) for the week.
2. Run `say.mjs` for each, two or three at a time in separate terminals. Listen to each winner and
   re-run any that sound off.
3. Then the rest of the reel steps (scene, H3 clip, captions, `reel.mjs`), then `schedule.mjs` for the
   upload packs. Scheduling in the platforms' own tools is the owner's job.

## Setup (once per machine)
- Python environment for the checks: see the top of `media/audio_check.py`. Without it only
  Whisper judges, and that is not enough.
- Not in git: `media/host/*.mp3` (Gunnar's clips), `media/host/*.url` (upload cache), `.env` (fal key).
