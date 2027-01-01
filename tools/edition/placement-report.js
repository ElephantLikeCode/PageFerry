// Frozen exports only. Keep the denominators and the follow-up panels separate.
(() => {
  "use strict";
  const data = @PLACEMENT@;
  const en = document.documentElement.lang === "en";
  const say = (zh, english) => en ? english : zh;
  const num = n => n.toLocaleString(en ? "en-US" : "zh-CN");
  const pick = document.getElementById("r2group");
  const table = document.getElementById("r2results");
  const notes = document.getElementById("r2notes");
  const names = {
    baseline: say("页渡 R1", "PageFerry R1"),
    experiment: say("原实验版", "Experiment"),
    candidate: say("页渡 R2", "PageFerry R2"),
    gamma: say("Gamma 默认", "Gamma"),
    plain: say("Gamma 普通", "Gamma plain"),
  };
  const make = (tag, value) => {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  };
  function show() {
    const panel = data[pick.value];
    const choice = pick.selectedOptions[0].text;
    const {documents, known, unknown, edited, paired} = panel;
    const count = num(known);
    table.caption.textContent = say(
      choice + " · " + num(documents) + " 对文档，" + count + " 条有参照",
      choice + " · " + num(documents) + " pairs, " + count + " scorable marks"
    );
    const body = table.tBodies[0];
    body.replaceChildren();
    for (const [name, label] of Object.entries(names)) {
      const r = panel[name];
      if (!r) continue;
      const row = body.insertRow();
      const key = make("th", pick.value === "regression" && name === "baseline"
        ? say("初版 0.13.0", "0.13.0") : label);
      key.scope = "row";
      row.append(key);
      for (const stat of [r.exact, r.off, r.held]) {
        row.insertCell().textContent = known ? num(stat) : "—";
      }
      row.insertCell().textContent = known ? (r.exact * 100 / known).toFixed(2) + "%" : "—";
      if (name === "candidate") row.className = "r2new";
    }
    const lines = [];
    if (known && paired) {
      const b = num(paired.both), p = num(paired.only_candidate), g = num(paired.only_gamma);
      lines.push(say(
        "页渡 R2 和 Gamma 默认都放对了 " + b + " 条。仅页渡放对 " + p + " 条，仅 Gamma 放对 " + g + " 条。",
        "R2 and Gamma both matched " + b + ". R2 alone matched " + p + " and Gamma alone matched " + g + "."
      ));
    }
    if (!known) lines.push(say("没有可靠参照，无法比较准确性。", "No reference targets. Accuracy cannot be compared."));
    for (const [field, total, note, detail] of [
      ["unknown_written", unknown, "无参照", "without a target"],
      ["edited_written", edited, "另列为改写或对照", "editorial or control marks"],
    ]) {
      if (!total) continue;
      const p = num(panel.candidate[field]);
      const g = panel.gamma ? say("，Gamma 默认写入 " + num(panel.gamma[field]) + " 条", " and Gamma wrote " + num(panel.gamma[field])) : "";
      lines.push(say(
        num(total) + " 条" + note + "的批注中，R2 写入 " + p + " 条" + g + "。",
        "Of " + num(total) + " " + detail + ", R2 wrote " + p + g + "."
      ));
    }
    notes.textContent = lines.join(en ? " " : "");
  }
  pick.addEventListener("change", show);
  show();
})();
