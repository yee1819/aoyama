import { scoreText } from "./store.js";

export const PB_GRADES = ["高校", "1年", "2年", "3年", "4年"];

const ITEMS_BY_SEX = {
  "男": ["five_5000m", "ten_10000m", "half_marathon"],
  "女": ["fifteen_1500m", "three_3000m", "five_5000m", "ten_10000m", "half_marathon"],
};
const DISTANCE_M = { fifteen_1500m: 1500, three_3000m: 3000, five_5000m: 5000, ten_10000m: 10000, half_marathon: 21097.5 };
const TIERS = { five_5000m: [810, 825, 840], ten_10000m: [1680, 1710, 1740], half_marathon: [3720, 3780, 3840] };

export function pbItemsForSex(sex) {
  return ITEMS_BY_SEX[sex] || ITEMS_BY_SEX["男"];
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]
  ));
}

export function pbMatrixRows(store, student) {
  const yearBests = store.yearBests(student.id, { include: "all" });
  return pbItemsForSex(student.sex || "男").map((item) => {
    const cells = yearBests.get(item) || {};
    const best = Object.values(cells).reduce(
      (current, record) => (!current || record.seconds < current.seconds ? record : current),
      null,
    );
    return {
      item,
      label: item === "half_marathon" ? "ハーフ" : store.itemLabel(item),
      cells,
      best,
    };
  });
}

export function pbMatrixHtml(store, student, { pace = false, date = false, color = false } = {}) {
  const rows = pbMatrixRows(store, student);
  const cellHtml = (record, best, item) => {
    if (!record) return `<span class="pb-matrix-empty">—</span>`;
    const timeClass = `time${record.id === best?.id ? " pb-cell" : ""}`;
    const extras = [];
    const paceMeters = DISTANCE_M[item];
    if (pace && paceMeters) {
      const value = record.seconds / (paceMeters / 1000);
      const minutes = Math.floor(value / 60);
      extras.push(`<span>配速 ${minutes}:${(value - minutes * 60).toFixed(1).padStart(4, "0")}/km</span>`);
    }
    if (date && record.date) {
      extras.push(`<span>樹立日 ${record.remark === "高校時代" ? "高校" : String(record.date).replaceAll("-", "/")}</span>`);
    }
    let tier = "";
    if (color && TIERS[item]) {
      const [gold, silver, bronze] = TIERS[item];
      tier = record.seconds <= gold ? " pb-tier-gold" : record.seconds <= silver ? " pb-tier-silver"
        : record.seconds <= bronze ? " pb-tier-bronze" : "";
    }
    const value = (tier || extras.length)
      ? `<span class="pb-score-box${tier}"><span class="${timeClass}">${scoreText(record)}</span>`
        + (extras.length ? `<span class="pb-overview-meta">${extras.join("")}</span>` : "")
        + `</span>`
      : `<span class="${timeClass}">${scoreText(record)}</span>`;
    if (!record.competitionId) return value;
    return `<a href="race.html?type=competition&id=${record.competitionId}"
      title="${escapeHtml(record.competitionName || "大会詳細へ")}">${value}</a>`;
  };
  return `<div class="table-wrap pb-matrix-wrap">
    <table class="data compact pb-matrix">
      <thead><tr><th>種目</th>${PB_GRADES.map((grade) => `<th class="num">${grade}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((row) => `<tr>
        <th scope="row">${escapeHtml(row.label)}</th>
        ${PB_GRADES.map((_, grade) => `<td class="num">${cellHtml(row.cells[grade], row.best, row.item)}</td>`).join("")}
      </tr>`).join("")}</tbody>
    </table>
  </div>`;
}
