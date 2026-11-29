const levelSelect = document.getElementById("level");
const groupSelect = document.getElementById("group");
const opponentSelect = document.getElementById("opponent");
const stageControl = document.getElementById("stage-control");
const stageSelect = document.getElementById("story-stage");
const stageLabels = {intro: "First guest", cogsworth: "Cogsworth", oren: "Oren", fenwick: "Expedition", aster: "Aster", rowan: "Chapter two", bramble_garden: "After Rowan", last_game: "After the garden"};
for (const [value, label] of Object.entries(stageLabels)) stageSelect.add(new Option(label, value));
stageSelect.value = "last_game";
const rivalLevels = ["easy", "medium", "hard", "impossible"];
levelSelect.add(new Option("All difficulties", "all"));
for (const level of rivalLevels) {
  levelSelect.add(new Option(cap(level), level));
}
levelSelect.value = "all";
for (const group of new Set(ENCOUNTERS.map(entry => entry.group))) {
  groupSelect.add(new Option(group));
}

const campaignAlternates = new Map(ENCOUNTERS.filter(e => e.storyDeck).map(e => [e.easyDeck, e.storyDeck]));
function campaignDeck(id) {
  return campaignAlternates.get(id) || id;
}

function showOpponents() {
  const previous = opponentSelect.value;
  opponentSelect.replaceChildren();
  ENCOUNTERS.forEach((entry, index) => {
    if (entry.group === groupSelect.value) {
      opponentSelect.add(new Option(entry.name + (entry.storyDeck ? " (alternate)" : ""), index));
    }
  });
  if ([...opponentSelect.options].some(option => option.value === previous)) opponentSelect.value = previous;
  showRoster();
}

function showRoster() {
  const entry = ENCOUNTERS[opponentSelect.value];
  stageControl.hidden = !entry.stages;
  if (entry.stages) {
    for (const option of stageSelect.options) option.disabled = !entry.stages[option.value];
    if (!entry.stages[stageSelect.value]) stageSelect.value = Object.keys(stageLabels).find(stage => entry.stages[stage]);
  }
  const levels = entry.stages ? entry.stages[stageSelect.value] : entry.levels;
  const host = document.getElementById("roster");
  host.replaceChildren(el("h2", "", entry.name));
  if (entry.storyDeck) host.append(el("p", "note", "Alternate family deck. The campaign uses " + FAMILY_NAMES[ENCOUNTERS.find(e => e.easyDeck === entry.storyDeck).family] + " at this encounter."));
  const practice = entry.group === "Lessons" && (entry.name.endsWith("First lesson") || entry.name === "Practice table");
  if (levelSelect.value === "all") {
    const table = el("table", "deck-comparison");
    table.createCaption().textContent = "Copies per difficulty";
    const header = table.createTHead().insertRow();
    for (const title of ["Card", ...rivalLevels.map(cap)]) {
      const cell = el("th", "", title);
      cell.scope = "col";
      header.append(cell);
    }
    const body = table.createTBody();
    function addRow(label, values) {
      const row = body.insertRow();
      const name = el("th");
      name.scope = "row";
      name.append(label);
      row.append(name);
      for (const value of values) row.insertCell().textContent = value;
    }
    addRow("Deck size", rivalLevels.map(l => Object.values(levels[l].cards).reduce((a,b) => a+b, 0)));
    addRow("Opening hand", rivalLevels.map(l => levels[l].hand));
    const ids = new Set(rivalLevels.flatMap(l => Object.keys(levels[l].cards)));
    for (const card of SORTED.filter(c => ids.has(c.id))) {
      const button = el("button", "compare-card");
      button.append(art(card), el("strong", "", card.n), rarityLabel(card));
      button.onclick = () => openCard(card);
      addRow(button, rivalLevels.map(l => levels[l].cards[card.id] || "—"));
    }
    const wrap = el("div", "comparison-scroll");
    wrap.append(table);
    host.append(wrap);
    for (const l of rivalLevels) if (levels[l].board.length) {
      host.append(el("p", "note", cap(l) + " starts on the table: " +
        levels[l].board.map(([lane, id]) => byId[id].n + " in lane " + lane).join(", ")));
    }
    return;
  }
  const level = levelSelect.value;
  const roster = levels[level];
  const section = el("section");
  const total = Object.values(roster.cards).reduce((sum, copies) => sum + copies, 0);
  section.append(el("h3", "", cap(level)), el("p", "note", total + " cards · " + roster.hand + " in opening hand"));
  if (entry.easyDeck && !entry.storyDeck) {
    const link = el("a", "chip", level === "easy" ? "Edit this Easy deck →" : "View in progression →");
    link.href = "#" + level + "-mode/" + entry.easyDeck;
    section.append(link);
  }
  if (roster.board.length) section.append(el("p", "note", "Already on the table: " +
    roster.board.map(([lane, id]) => byId[id].n + " in lane " + lane).join(", ")));
  section.append(rosterCards(roster.cards, practice));
  host.append(section);
}

function rosterCards(cards, practice = false) {
  const list = el("div", "roster-list");
  const ids = Object.keys(cards).sort((a, b) =>
    byId[a].c - byId[b].c || byId[a].n.localeCompare(byId[b].n));
  for (const id of ids) {
    const card = byId[id];
    const tile = el("div", "roster-card");
    const button = el("button", "face roster-face");
    button.append(art(card));
    button.append(el("strong", "", cards[id] + " × " + card.n));
    const stats = practice && id === "rabbit"
      ? "1 attack · 1 health (practice)" : card.a + " attack · " + card.h + " health";
    const details = el("span", "note");
    details.append(rarityLabel(card), " · " + costText(card) + " · " + (card.t === "unit" ? stats : cap(card.t)));
    button.append(details);

    button.onclick = () => openCard(card);
    tile.append(button, cardEffect(card, "fx"));
    list.append(tile);
  }
  return list;
}

stageSelect.onchange = showRoster;
levelSelect.onchange = showOpponents;
groupSelect.onchange = showOpponents;
opponentSelect.onchange = showRoster;
showOpponents();

function showStartingPack() {
  const [section, id] = location.hash.slice(1).split("/");
  if (section !== "starting-packs") return;
  const family = STARTING_FAMILIES.includes(id) ? id : STARTING_FAMILIES[0];
  const links = STARTING_FAMILIES.map(f => {
    const link = el("a", "chip", FAMILY_NAMES[f]);
    link.href = "#starting-packs/" + f;
    if (f === family) link.setAttribute("aria-current", "page");
    return link;
  });
  document.getElementById("pack-families").replaceChildren(...links);
  const cards = {};
  for (const id of BASE[family]) cards[id] = (cards[id] || 0) + 1;
  document.getElementById("pack-roster").replaceChildren(el("h3", "", FAMILY_NAMES[family] + " starting pack"), rosterCards(cards));
}
window.addEventListener("hashchange", showStartingPack);
showStartingPack();
