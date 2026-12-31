"use strict";

const STORAGE_KEY = "verse-and-voice-songs-v1";
const $ = (selector) => document.querySelector(selector);
const sample = {
  id: "sample-song",
  title: "Meet Me in the Morning",
  artist: "A little song to get you started",
  duration: 210,
  sections: [
    { voice: "male", name: "Verse 1", text: "When the city wakes up slowly\nAnd the sunlight finds the street\nI will follow every golden ray\nTo the place where we will meet" },
    { voice: "female", name: "Verse 2", text: "There's a melody in the distance\nLike a promise in the air\nEvery road is a little brighter\nKnowing that I'll find you there" },
    { voice: "both", name: "Chorus", text: "Meet me in the morning light\nWe'll sing until the world feels right\nSide by side, we'll find our way\nAnd make a song of every day" },
    { voice: "male", name: "Verse 3", text: "When the evening settles softly\nAnd the day is winding down\nI'll remember all the little things\nThe sweetest moments that we found" },
    { voice: "both", name: "Final chorus", text: "Meet me in the morning light\nWe'll sing until the world feels right\nSide by side, we'll find our way\nAnd make a song of every day" }
  ]
};
const VOICES = { male: "Male", female: "Female", both: "Together" };
const VOICE_WORDS = new Map(Object.entries({
  male: "male", m: "male", he: "male", boy: "male",
  female: "female", f: "female", she: "female", girl: "female",
  together: "both", both: "both", b: "both", duet: "both", all: "both"
}));
const PART_NAME = /^(intro|verse|pre[- ]?chorus|post[- ]?chorus|chorus|hook|bridge|refrain|interlude|outro|coda|pallavi|anupallavi|charanam|mukhda|antara)( ?\d+)?$/i;
const CLEAR_VOICE = /^(male|female|together|both|duet|m|f|m ?[\/&+] ?f)$/i;
// A word sung by someone other than the part's singer, e.g. {F:zara}.
const WORD_TAG = /\{\s*(male|female|together|both|m|f|b)\s*[:：]\s*([^{}]*)\}/gi;
const TAGS = { male: "M", female: "F", both: "B" };

function readVoice(word) {
  const key = word.toLowerCase().replace(/\s/g, "");
  if (/^(male|m)([\/&+]|and)(female|f)$|^(female|f)([\/&+]|and)(male|m)$/.test(key)) return "both";
  return VOICE_WORDS.get(key);
}
const splitLabel = (label) => label.split(/\s*[:：|]\s*|\s+[-–—]\s+/).map((token) => token.trim()).filter(Boolean);
function fromTokens(tokens) {
  const voiceToken = tokens.find(readVoice);
  return { voice: voiceToken && readVoice(voiceToken), name: tokens.filter((token) => token !== voiceToken).join(" - ") };
}
// Reads labels such as "Male:", "F: a line", "[Female: Verse 2]" or a heading like "Chorus".
function readMarker(line) {
  const bracketed = line.match(/^\[([^\]]+)\]$/) || line.match(/^\(([^)]+)\)$/);
  if (bracketed) {
    const tokens = splitLabel(bracketed[1]);
    // Round brackets are often backing vocals, so they need a recognised label.
    if (line[0] !== "[" && !tokens.some((token) => CLEAR_VOICE.test(token) || PART_NAME.test(token))) return null;
    return fromTokens(tokens);
  }
  const tagged = line.match(/^[\[(]([^\])]+)[\])]\s*(.+)$/);
  if (tagged && CLEAR_VOICE.test(tagged[1])) return { voice: readVoice(tagged[1]), text: tagged[2] };
  const labelled = line.match(/^([a-z][a-z0-9 \/&+–—-]*?)\s*(?:\(([^)]*)\))?\s*[:：]\s*(.*)$/i);
  if (labelled) {
    const head = splitLabel(labelled[1]);
    if (head.every((token) => readVoice(token) || PART_NAME.test(token))) {
      return { ...fromTokens([...head, ...splitLabel(labelled[2] ?? "")]), text: labelled[3] };
    }
  }
  const dashed = line.match(/^(male|female|duet|m|f)\s*[-–—](?:\s+(.*))?$/i);
  if (dashed) return { voice: readVoice(dashed[1]), text: dashed[2] };
  if (/^(male|female|duet)$/i.test(line)) return { voice: readVoice(line) };
  const heading = line.match(/^([^()]+?)\s*(?:\(([^)]*)\))?$/);
  if (heading && PART_NAME.test(heading[1]) && (!heading[2] || readVoice(heading[2]))) {
    return fromTokens([heading[1], ...splitLabel(heading[2] ?? "")]);
  }
  return null;
}
// "Zara {F:zara}" becomes two words, the second one sung by the female.
function splitWords(line) {
  const words = [];
  let voice;
  let space = false;
  line.split(WORD_TAG).forEach((piece, i) => {
    if (i % 3 === 1) { voice = readVoice(piece); return; }
    piece.split(/(\s+)/).forEach((token) => {
      if (!token) return;
      if (!token.trim()) { space = true; return; }
      words.push({ text: token, voice: i % 3 === 2 ? voice : undefined, space: space && words.length > 0 });
      space = false;
    });
  });
  return words;
}
function joinWords(words, base) {
  const runs = [];
  words.forEach((word) => {
    const voice = word.voice === base ? undefined : word.voice;
    const run = runs[runs.length - 1];
    if (run && run.voice === voice) run.text += (word.space ? " " : "") + word.text;
    else runs.push({ voice, space: word.space, text: word.text });
  });
  return runs.map((run) => (run.space ? " " : "") + (run.voice ? `{${TAGS[run.voice]}:${run.text}}` : run.text)).join("");
}
// Turns a mid-line label, as in "Zara F: zara", into a word tag.
function tagInline(line) {
  const pieces = line.split(/\s+(M|F|B|Male|Female|Both)\s*[:：]\s*/);
  let result = pieces[0];
  for (let i = 1; i < pieces.length; i += 2) {
    if (pieces[i + 1].trim()) result += ` {${pieces[i][0]}:${pieces[i + 1].trim()}}`;
  }
  return result;
}
// Everyone heard in a part: its own singer plus any word tags.
function singers(part) {
  const found = new Set(part.text.split("\n").flatMap(splitWords).map((word) => word.voice || part.voice));
  return Object.keys(VOICES).filter((voice) => found.has(voice));
}
// A voice applies until the next label. A new voice or heading starts a new part;
// blank lines stay inside the part as stanza gaps.
function parseLyrics(text, voice = "both") {
  const parts = [];
  let name = "";
  let part = null;
  let gap = 0;
  text.split(/\r?\n/).forEach((raw, index) => {
    let line = raw.trim();
    if (!line) { gap += 1; return; }
    const marker = readMarker(line);
    if (marker) {
      if (marker.name || (marker.voice && (marker.voice !== voice || gap))) part = null;
      voice = marker.voice || voice;
      name = marker.name || name;
      line = marker.text?.trim();
      if (!line) return;
    }
    if (!part) {
      part = { voice, name, rows: [] };
      parts.push(part);
      name = "";
    }
    part.rows.push({ index, text: tagInline(line), gap });
    gap = 0;
  });
  return parts.map((item) => ({
    ...item,
    text: item.rows.map((row, i) => (i ? "\n".repeat(row.gap + 1) : "") + row.text).join("")
  }));
}
function formatLyrics(sections) {
  return sections.map((section) => {
    const label = section.name ? `[${VOICES[section.voice]}: ${section.name}]` : `${VOICES[section.voice]}:`;
    return `${label}\n${section.text}`;
  }).join("\n\n");
}
// The preview lists every stanza, so each one can be given a voice on its own.
function splitStanzas(parts) {
  const stanzas = [];
  parts.forEach((part) => part.rows.forEach((row, i) => {
    if (!i || row.gap) {
      stanzas.push({ voice: part.voice, name: i ? "" : part.name, rows: [row], text: row.text });
    } else {
      const stanza = stanzas[stanzas.length - 1];
      stanza.rows.push(row);
      stanza.text += `\n${row.text}`;
    }
  }));
  return stanzas;
}

let songs;
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  songs = saved === null ? [sample] : JSON.parse(saved);
  if (!Array.isArray(songs)) throw new Error("Invalid songbook data");
} catch (error) {
  alert("Your songbook could not be loaded. Your saved data has not been overwritten.");
  throw error;
}
let selectedId = songs[0]?.id ?? null;
let editingId = null;
let openedDraft = "";
let elapsed = 0;
let startedAt = null;
let frame = null;
let running = false;
let duration = 0;
let reorderingSongs = false;

const currentSong = () => songs.find((song) => song.id === selectedId);
const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
function saveSongs(nextSongs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSongs));
    songs = nextSongs;
    return true;
  } catch (error) {
    alert("Could not save your songbook on this device. Check your browser storage settings and try again.");
    return false;
  }
}
function renderLibrary() {
  const list = $("#song-list");
  list.replaceChildren();
  list.classList.toggle("reordering", reorderingSongs);
  $("#song-count").textContent = `(${songs.length})`;
  $("#reorder-songs").textContent = reorderingSongs ? "Done" : "⇅ Reorder";
  $("#reorder-songs").disabled = !reorderingSongs && songs.length < 2;
  // Moving songs needs the whole list, so search is off while reordering.
  $("#search").disabled = reorderingSongs;
  const query = $("#search").value.trim().toLowerCase();
  const matches = songs.filter((song) => `${song.title} ${song.artist}`.toLowerCase().includes(query));
  if (!matches.length) {
    const message = document.createElement("p");
    message.className = "no-results";
    message.textContent = query ? "No songs found." : "Your library is empty.";
    list.append(message);
  }
  matches.forEach((song, index) => {
    const button = document.createElement("button");
    button.className = `song-item${song.id === selectedId ? " active" : ""}`;
    if (song.id === selectedId) button.setAttribute("aria-current", "true");
    const icon = document.createElement("span");
    icon.className = "song-item-icon";
    icon.textContent = "♫";
    const text = document.createElement("span");
    const title = document.createElement("strong");
    const artist = document.createElement("small");
    title.textContent = song.title;
    artist.textContent = song.artist || "Untitled artist";
    text.append(title, artist);
    button.append(icon, text);
    button.addEventListener("click", () => {
      selectedId = song.id;
      renderSong();
      if (!reorderingSongs) showLibrary(false);
    });
    if (!reorderingSongs) { list.append(button); return; }
    const row = document.createElement("div");
    row.className = "song-row";
    row.append(button, moveArrows(song, index));
    list.append(row);
  });
}
function moveArrows(song, index) {
  const group = document.createElement("div");
  group.className = "move-buttons";
  [[-1, "↑", "up"], [1, "↓", "down"]].forEach(([step, arrow, direction]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "move";
    button.textContent = arrow;
    button.setAttribute("aria-label", `Move ${song.title} ${direction}`);
    button.dataset.step = step;
    button.disabled = index + step < 0 || index + step >= songs.length;
    button.addEventListener("click", () => moveSong(index, step));
    group.append(button);
  });
  return group;
}
function moveSong(index, step) {
  const reordered = [...songs];
  [reordered[index], reordered[index + step]] = [reordered[index + step], reordered[index]];
  if (!saveSongs(reordered)) return;
  renderLibrary();
  // Keep the pressed arrow focused and in view, so it can be tapped again.
  const row = $("#song-list").children[index + step];
  const arrow = row.querySelector(`[data-step="${step}"]:not(:disabled)`) ?? row.querySelector(".move:not(:disabled)");
  arrow.focus({ preventScroll: true });
  arrow.scrollIntoView({ block: "nearest" });
}
// On phones the song list covers the screen only while it is open.
function showLibrary(open) {
  $(".app").classList.toggle("library-open", open);
  if (!open && reorderingSongs) {
    reorderingSongs = false;
    renderLibrary();
  }
}
function stopPlayback() {
  running = false;
  startedAt = null;
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  $("#play-icon").textContent = "▶";
  $("#play-label").textContent = elapsed > 0 && elapsed < duration ? "Resume scrolling" : "Start scrolling";
  $("#duration-minutes").disabled = false;
  $("#duration-seconds").disabled = false;
}
function updateProgress() {
  const progress = duration ? Math.min(elapsed / duration, 1) : 0;
  $("#progress-bar").style.width = `${progress * 100}%`;
  $("#progress-time").textContent = `${formatTime(elapsed)} / ${formatTime(duration)}`;
}
function resetPlayback() {
  stopPlayback();
  elapsed = 0;
  $("#lyrics-scroll").scrollTop = 0;
  $("#duration-error").textContent = "";
  updateProgress();
  $("#play-label").textContent = "Start scrolling";
}
function readDuration() {
  const minutes = Number($("#duration-minutes").value);
  const seconds = Number($("#duration-seconds").value);
  if (!Number.isInteger(minutes) || !Number.isInteger(seconds) || $("#duration-minutes").value === "" || $("#duration-seconds").value === "" || minutes < 0 || minutes > 599 || seconds < 0 || seconds > 59 || minutes * 60 + seconds <= 0) {
    $("#duration-error").textContent = "Enter a duration greater than zero; seconds must be between 0 and 59.";
    return null;
  }
  $("#duration-error").textContent = "";
  return minutes * 60 + seconds;
}
function renderSong() {
  stopPlayback();
  elapsed = 0;
  const song = currentSong();
  $("#song-view").hidden = !song;
  $("#empty-state").hidden = !!song;
  renderLibrary();
  if (!song) return;
  $("#song-title").textContent = song.title;
  $("#breadcrumb-title").textContent = song.title.toUpperCase();
  $("#song-artist").textContent = song.artist || "Untitled artist";
  duration = song.duration;
  $("#duration-minutes").value = Math.floor(duration / 60);
  $("#duration-seconds").value = String(duration % 60).padStart(2, "0");
  renderParts($("#lyrics"), song.sections);
  resetPlayback();
}
// Draws parts. `onPick` makes part labels tappable and `onWord` makes every word tappable.
function renderParts(container, parts, { onPick, onWord } = {}) {
  container.replaceChildren(...parts.map((part, index) => {
    const voices = singers(part);
    const mixed = voices.length > 1;
    const block = document.createElement("div");
    block.className = `lyric-section ${mixed ? "mixed" : voices[0]}`;
    // A word-by-word part has no single singer to cycle, so its label stays plain.
    const pickable = onPick && !mixed;
    const label = document.createElement(pickable ? "button" : "p");
    label.className = "section-label";
    label.textContent = voices.map((voice) => VOICES[voice]).join(" & ");
    if (part.name) {
      const name = document.createElement("span");
      name.textContent = ` / ${part.name}`;
      label.append(name);
    }
    if (pickable) {
      label.type = "button";
      label.title = "Change who sings this part";
      label.addEventListener("click", () => {
        onPick(part, voices[0]);
        container.children[index]?.querySelector("button.section-label")?.focus({ preventScroll: true });
      });
    }
    const text = document.createElement("p");
    text.className = "lyric-text";
    let rowNumber = 0;
    part.text.split("\n").forEach((line, i) => {
      if (i) text.append("\n");
      if (!mixed && !onWord) { text.append(line.replace(WORD_TAG, "$2")); return; }
      const row = line && part.rows?.[rowNumber++];
      splitWords(line).forEach((word, position) => {
        const voice = word.voice || part.voice;
        const piece = document.createElement(onWord ? "button" : "span");
        piece.textContent = word.text;
        if (mixed) piece.className = `sung-${voice}`;
        if (onWord) {
          piece.type = "button";
          piece.classList.add("word");
          piece.title = `${VOICES[voice]} (tap to change)`;
          piece.addEventListener("click", () => {
            const at = [...container.querySelectorAll(".word")].indexOf(piece);
            onWord(part, row, position);
            container.querySelectorAll(".word")[at]?.focus({ preventScroll: true });
          });
        }
        if (word.space) text.append(" ");
        text.append(piece);
      });
    });
    block.append(label, text);
    return block;
  }));
}
// Hands one word to the next singer by rewriting only that line of `input`.
function switchWord(input, part, row, position) {
  const voices = Object.keys(VOICES);
  const words = splitWords(row.text);
  words[position].voice = voices[(voices.indexOf(words[position].voice || part.voice) + 1) % voices.length];
  const lines = input.value.split("\n");
  const line = lines[row.index].trimEnd();
  const lyric = (readMarker(line.trim())?.text ?? line).trim();
  lines[row.index] = line.slice(0, line.length - lyric.length) + joinWords(words, part.voice);
  input.value = lines.join("\n");
}
function tick(now) {
  if (!running) return;
  if (startedAt === null) startedAt = now - elapsed * 1000;
  elapsed = Math.min((now - startedAt) / 1000, duration);
  const viewport = $("#lyrics-scroll");
  viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) * (elapsed / duration);
  updateProgress();
  if (elapsed >= duration) { stopPlayback(); return; }
  frame = requestAnimationFrame(tick);
}
function updatePreview() {
  const input = $("#lyrics-input");
  const stanzas = splitStanzas(parseLyrics(input.value));
  const voices = Object.keys(VOICES);
  renderParts($("#preview"), stanzas, {
    onPick: (stanza, current) => {
      const next = voices[(voices.indexOf(current) + 1) % voices.length];
      setVoice(stanza.rows[0].index, stanza.rows[stanza.rows.length - 1].index, next);
    },
    onWord: (stanza, row, position) => { switchWord(input, stanza, row, position); updatePreview(); }
  });
  const sung = stanzas.map(singers);
  const counts = voices.map((voice) => `${VOICES[voice]} ${sung.filter((list) => list.length === 1 && list[0] === voice).length}`);
  const mixed = sung.filter((list) => list.length > 1).length;
  if (mixed) counts.push(`Word by word ${mixed}`);
  $("#part-summary").textContent = stanzas.length
    ? `Stanzas: ${counts.join(" · ")}. Tap a word to switch its singer, or a label for the whole stanza.`
    : "Your separated parts will appear here.";
}
// Shows the section being typed with tappable words, for word-by-word duets.
function updateSectionWords() {
  const input = $("#section-lyrics");
  const parts = parseLyrics(input.value, $("#section-voice").value);
  $("#section-words-box").hidden = !parts.length;
  renderParts($("#section-words"), parts, {
    onWord: (part, row, position) => { switchWord(input, part, row, position); updateSectionWords(); }
  });
}
// Rewrites the pasted text so the lyric lines from `first` to `last` are sung by `voice`.
function setVoice(first, last, voice) {
  const input = $("#lyrics-input");
  const parts = parseLyrics(input.value);
  const rows = parts.flatMap((part) => part.rows);
  const picked = rows.filter((row) => row.index >= first && row.index <= last);
  if (!picked.length) return null;
  const sections = [];
  parts.forEach((part) => {
    let section = null;
    part.rows.forEach((row, position) => {
      const isPicked = picked.includes(row);
      const rowVoice = isPicked ? voice : part.voice;
      // Choosing a singer for whole lines replaces any word-by-word tags on them.
      const rowText = isPicked ? row.text.replace(WORD_TAG, "$2") : row.text;
      if (section?.voice === rowVoice) section.text += "\n".repeat(row.gap + 1) + rowText;
      else sections.push(section = { voice: rowVoice, name: position ? "" : part.name, text: rowText });
    });
  });
  input.value = formatLyrics(sections);
  updatePreview();
  return { from: rows.indexOf(picked[0]), count: picked.length };
}
function selectRows({ from, count }) {
  const input = $("#lyrics-input");
  const rows = parseLyrics(input.value).flatMap((part) => part.rows);
  const lines = input.value.split("\n");
  const startOf = (index) => lines.slice(0, index).reduce((total, line) => total + line.length + 1, 0);
  const last = rows[from + count - 1].index;
  input.focus();
  input.setSelectionRange(startOf(rows[from].index), startOf(last) + lines[last].length);
}
const readDraft = () => JSON.stringify(["#edit-title", "#edit-artist", "#lyrics-input", "#section-name", "#section-lyrics"].map((id) => $(id).value));
function showSectionForm(show) {
  $("#section-form").hidden = !show;
  $("#open-section").hidden = show;
  $("#section-name").value = "";
  $("#section-lyrics").value = "";
  $("#section-message").textContent = "";
  updateSectionWords();
}
// Adds the section being typed to the end of the pasted lyrics.
function appendSection() {
  const text = $("#section-lyrics").value.trim();
  if (!text) {
    $("#section-message").textContent = "Type the lyrics for this section first.";
    $("#section-lyrics").focus();
    return;
  }
  const input = $("#lyrics-input");
  const name = $("#section-name").value.replace(/[\[\]]/g, "").trim();
  const section = formatLyrics([{ voice: $("#section-voice").value, name, text }]);
  input.value = [input.value.trimEnd(), section].filter(Boolean).join("\n\n");
  input.scrollTop = input.scrollHeight;
  $("#section-name").value = "";
  $("#section-lyrics").value = "";
  $("#section-message").textContent = "Added to the end of the song. Add another, or save the song.";
  $("#editor-error").textContent = "";
  updateSectionWords();
  updatePreview();
  $("#preview").scrollTop = $("#preview").scrollHeight;
}
function openEditor(song = null) {
  stopPlayback();
  editingId = song?.id ?? null;
  $("#editor-title").textContent = song ? "Edit song" : "Add a song";
  $("#edit-title").value = song?.title ?? "";
  $("#edit-artist").value = song?.artist ?? "";
  $("#lyrics-input").value = song ? formatLyrics(song.sections) : "";
  $("#editor-error").textContent = "";
  showSectionForm(false);
  updatePreview();
  openedDraft = readDraft();
  $("#editor").showModal();
  $("#edit-title").focus();
}
function closeEditor() {
  if (readDraft() !== openedDraft && !confirm("Discard your changes?")) return;
  $("#editor").close();
}
// Returns the songs in a backup file, or null if it isn't a songbook backup.
function readBackup(text) {
  let list;
  try { list = JSON.parse(text); } catch { return null; }
  const valid = Array.isArray(list) && list.every((song) => typeof song?.title === "string" && song.title.trim()
    && Array.isArray(song.sections) && song.sections.length
    && song.sections.every((section) => Object.hasOwn(VOICES, section?.voice) && typeof section.text === "string"));
  if (!valid) return null;
  return list.map((song) => ({
    id: String(song.id || crypto.randomUUID()),
    title: song.title,
    artist: String(song.artist || ""),
    duration: Number.isInteger(song.duration) && song.duration > 0 ? song.duration : 180,
    sections: song.sections.map(({ voice, name, text }) => ({ voice, name: String(name || ""), text }))
  }));
}
// Adds new songs from a backup. Songs that differ are replaced only if the user agrees.
function restoreSongs(incoming) {
  const content = (song) => JSON.stringify([song.title, song.artist, song.duration, song.sections.map((s) => [s.voice, s.name, s.text])]);
  const current = new Map(songs.map((song) => [song.id, song]));
  const added = incoming.filter((song) => !current.has(song.id));
  let changed = incoming.filter((song) => current.has(song.id) && content(current.get(song.id)) !== content(song));
  if (changed.length && !confirm(`${changed.length} song(s) here differ from the backup. Replace them with the backup versions?`)) changed = [];
  const replacements = new Map(changed.map((song) => [song.id, song]));
  let restored = [...songs.map((song) => replacements.get(song.id) ?? song), ...added];
  // Songs that aren't in the backup stay at the end of the backup's order.
  const place = new Map(incoming.map((song, index) => [song.id, index]));
  const ordered = [...restored].sort((a, b) => (place.get(a.id) ?? incoming.length) - (place.get(b.id) ?? incoming.length));
  const reorder = ordered.some((song, index) => song !== restored[index]) && confirm("Put your songs in the backup's order too?");
  if (reorder) restored = ordered;
  if (!saveSongs(restored)) return;
  selectedId = added[0]?.id ?? selectedId;
  renderSong();
  $("#backup-status").textContent = `Restored: ${added.length} added, ${changed.length} updated${reorder ? ", order applied" : ""}.`;
}
$("#backup").addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(songs, null, 2)], { type: "application/json" }));
  link.download = `verse-and-voice-backup-${new Date().toLocaleDateString("en-CA")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  $("#backup-status").textContent = `Backed up ${songs.length} song(s) to your downloads.`;
});
$("#restore").addEventListener("click", () => $("#restore-file").click());
$("#restore-file").addEventListener("change", async (event) => {
  const [file] = event.target.files;
  event.target.value = "";
  if (!file) return;
  const incoming = readBackup(await file.text());
  if (!incoming) { $("#backup-status").textContent = "That file isn't a Verse & Voice backup."; return; }
  restoreSongs(incoming);
});
$("#open-library").addEventListener("click", () => showLibrary(true));
$("#close-library").addEventListener("click", () => showLibrary(false));
// Full screen hides the phone browser's bars; iPhones don't support it.
$("#fullscreen-button").hidden = !document.fullscreenEnabled;
$("#fullscreen-button").addEventListener("click", () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen();
});
$("#search").addEventListener("input", renderLibrary);
$("#reorder-songs").addEventListener("click", () => {
  reorderingSongs = !reorderingSongs;
  $("#search").value = "";
  renderLibrary();
});
$("#new-song").addEventListener("click", () => openEditor());
$("#empty-add").addEventListener("click", () => openEditor());
$("#edit-song").addEventListener("click", () => openEditor(currentSong()));
$("#close-editor").addEventListener("click", closeEditor);
$("#cancel-editor").addEventListener("click", closeEditor);
$("#editor").addEventListener("cancel", (event) => { event.preventDefault(); closeEditor(); });
$("#lyrics-input").addEventListener("input", () => { $("#editor-error").textContent = ""; updatePreview(); });
$("#open-section").addEventListener("click", () => {
  showSectionForm(true);
  $("#section-lyrics").focus();
  $("#section-form").scrollIntoView({ block: "nearest" });
});
$("#cancel-section").addEventListener("click", () => {
  if ($("#section-lyrics").value.trim() && !confirm("Discard this section?")) return;
  showSectionForm(false);
});
$("#append-section").addEventListener("click", appendSection);
$("#section-lyrics").addEventListener("input", () => { $("#section-message").textContent = ""; updateSectionWords(); });
$("#section-voice").addEventListener("change", updateSectionWords);
$("#section-form").addEventListener("keydown", (event) => {
  // Enter in these fields must not save the whole song.
  if (event.key === "Enter" && event.target.matches("input, select")) { event.preventDefault(); appendSection(); }
});
document.querySelectorAll(".voice-button").forEach((button) => {
  button.addEventListener("click", () => {
    const input = $("#lyrics-input");
    const { value, selectionStart, selectionEnd, scrollTop } = input;
    const lineOf = (position) => value.slice(0, position).split("\n").length - 1;
    const end = value[selectionEnd - 1] === "\n" ? selectionEnd - 1 : selectionEnd;
    const range = selectionEnd > selectionStart ? setVoice(lineOf(selectionStart), lineOf(end), button.dataset.voice) : null;
    $("#editor-error").textContent = range ? "" : "Select the lyric lines first, then choose a voice.";
    if (range) { selectRows(range); input.scrollTop = scrollTop; }
  });
});
$("#song-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = $("#edit-title").value.trim();
  if (!title) { $("#edit-title").setCustomValidity("Enter a song title."); $("#edit-title").reportValidity(); return; }
  $("#edit-title").setCustomValidity("");
  // Include a section that was typed but not yet added, so saving never drops it.
  if ($("#section-lyrics").value.trim()) appendSection();
  const sections = parseLyrics($("#lyrics-input").value).map(({ voice, name, text }) => ({ voice, name, text }));
  if (!sections.length) {
    $("#editor-error").textContent = "Paste the lyrics before saving.";
    $("#lyrics-input").focus();
    return;
  }
  const existing = songs.find((song) => song.id === editingId);
  const song = { id: editingId ?? crypto.randomUUID(), title, artist: $("#edit-artist").value.trim(), duration: existing?.duration ?? 180, sections };
  const updated = existing ? songs.map((item) => item.id === editingId ? song : item) : [...songs, song];
  if (!saveSongs(updated)) return;
  selectedId = song.id;
  $("#editor").close();
  renderSong();
  showLibrary(false);
});
$("#edit-title").addEventListener("input", () => $("#edit-title").setCustomValidity(""));
$("#delete-song").addEventListener("click", () => {
  const song = currentSong();
  if (!song || !confirm(`Delete "${song.title}" from this device?`)) return;
  const remaining = songs.filter((item) => item.id !== song.id);
  if (!saveSongs(remaining)) return;
  selectedId = songs[0]?.id ?? null;
  renderSong();
});
$("#play-button").addEventListener("click", () => {
  if (running) { stopPlayback(); return; }
  const nextDuration = readDuration();
  if (nextDuration === null) return;
  const updated = songs.map((song) => song.id === selectedId ? { ...song, duration: nextDuration } : song);
  if (!saveSongs(updated)) return;
  if (duration !== nextDuration || elapsed >= nextDuration) { elapsed = 0; $("#lyrics-scroll").scrollTop = 0; }
  duration = nextDuration;
  running = true;
  startedAt = performance.now() - elapsed * 1000;
  $("#duration-minutes").disabled = true;
  $("#duration-seconds").disabled = true;
  $("#play-icon").textContent = "❚❚";
  $("#play-label").textContent = "Pause scrolling";
  updateProgress();
  frame = requestAnimationFrame(tick);
});
$("#reset-button").addEventListener("click", resetPlayback);
["#duration-minutes", "#duration-seconds"].forEach((selector) => {
  $(selector).addEventListener("change", () => {
    const nextDuration = readDuration();
    if (nextDuration !== null) {
      const updated = songs.map((song) => song.id === selectedId ? { ...song, duration: nextDuration } : song);
      if (!saveSongs(updated)) return;
      duration = nextDuration;
      resetPlayback();
    }
  });
});
renderSong();
