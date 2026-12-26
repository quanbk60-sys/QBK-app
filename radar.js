"use strict";
// Mục Radar QBK – tự tính lại các chỉ số kiểu A1Radar (qbk/a1radar/). Dữ liệu ở radar.enc.json (nén + mã hóa),
// tải ngầm ngay khi mở app; chi tiết từng coin ở radar_ct.enc.json (tải sau bản chính).
// Dùng chung DATA, PASS, decrypt, esc, $, store, render của index.html.
let RADAR = null, RADAR_ERR = null, RADAR_LOADING = null;
let CT = null, CT_SET = null, CT_LOADING = null, CT_ERR = null, CT_RETRY = 0;   // chi tiết coin: {id, ct} · mã coin có chi tiết
const RD = {view: "tt", sym: null, pop: null, ttab: "tong", spR: 180, ema: "bat", nbR: "1d", etf: "BTC", nhom: "nganh",
            nsort: "net", openId: null, q: "", sort: "hang", mfiR: 90, coh: 0, flowR: 90, cum: "24h",
            band: "1-100", win: "c24", san: "spot", openSec: null, more: false,
            menu: false, dsF: "all", dsQ: "", dsSel: "", elK: "gia_tri", elC: "all", elSel: "", ctw: "d30", nfw: "net1", unS: "fdv", pfS: "lsdi7", mfF: "all", spF: "all", nbrS: "BTC", nbrR: "7d",
            tk: "LINK", tsW: "30", tsF: "all", tsQ: "", tsSel: "", ukF: "all", ukQ: "", ukTop: "", urF: "all", ctB: "all", ctQ: "", acC: "LARGE", acK: "diem", acF: "all", acQ: "", acSel: "", mmK: "180", mmA: "", mmB: "", mmRun: "",
            cuW: "1d", cuD: "", hmW: "d1", hmP: "0", ptL: "all", ptD: "", ptP: "all", ptT: "all", ptK: "all", ptG: "0",
            svL: "spot", svN: "90", svM: "stack", svX: "all", dmL: "spot", dmN: "30", tvK: "net1", bbT: "bong", bbK: "1d", bbR: "100", bbQ: "",
            fav: [], gmCmp: "", gmQ: "", gmFav: "", gmR: "all", gmP: "0", mfQ: "", mfFav: "", mfR: "all", mfS: "all", mfK: "hang", mfP: "0",
            smT: "nganh", smV: "so", smW: "0", smSel: "", smN: "all", smQ: "", smFav: "", smR: "all", smP: "0", nhF: "100", nhQ: "", nhSel: "", spV: "tuoi", gmExt: null, tkp: {}, rec: []};
// menu đúng thứ tự A1Radar (09/12/2026): Chung · Market overview · Order flow · Radars & holders
// tên tiếng Việt, tên A1Radar để chữ nhỏ bên cạnh (19/12/2026, chủ duyệt) – [khoá, tên Việt, tên A1Radar]
const RD_MENU = [
  ["Chung", [["tt", "Bảng điều khiển", "Dashboard"], ["bub", "Bong bóng giá", "Bubbles"]]],
  ["Thị trường", [["kl", "Khối lượng giao dịch", "Trading Volume Overview"], ["sanvol", "Khối lượng theo sàn", "Exchange Volume Radar"],
                  ["unlock", "Lịch mở khoá", "Token Unlock"], ["nganh", "Ngành nổi bật", "Trending Sectors"], ["ct", "Ngược chiều BTC", "Countertrend vs BTC"],
                  ["ur", "Rủi ro mở khoá", "Unlock Risk Index"], ["vmd", "Lệch giá – khối lượng", "Volume Momentum Divergence"]]],
  ["Dòng lệnh", [["acc", "Sức tích luỹ", "Accumulation Strength Index"], ["dssi", "Tín hiệu tích luỹ DSSI", "Daily Signal Strength Index"],
                 ["elite", "Ví vốn chiến lược", "Elite Whale Radar"], ["mm", "Tích luỹ market maker", "MM Accumulation"],
                 ["nbr", "Mua / bán ròng", "Net Buy/Sell Volume"], ["dnof", "Dòng lệnh ròng ngày", "Daily Net Order Flow"],
                 ["hf", "Dòng ví theo hạng", "Holder Flow Index"], ["clus", "Cụm ví", "Clustering Wallets"],
                 ["hm", "Động lượng holder", "Holder Momentum"], ["perp", "Lệnh phái sinh cá voi", "Perp Trades Analysis"]]],
  ["Radar & holder", [["gem", "Điểm GEM", "Gem Radar"], ["mefi", "Động lượng MEFI", "Momentum Engine Flow Index"],
                      ["sm", "Động lượng ngành", "Sector Momentum"], ["nh", "Nhiệt câu chuyện", "Narrative Heat Radar"],
                      ["sp", "Vùng giá on-chain", "Smart Positioning Radar"], ["token", "Sức khoẻ token", "Token Health Scan"]]],
];
const RD_PAGE = Object.fromEntries(RD_MENU.flatMap(([g, ps]) => ps.map(([k, n, en]) => [k, {n, en, g}])));
try { const s = JSON.parse(store.get("qbk_rd") || "null"); if (s) Object.assign(RD, {view: RD_PAGE[s.view] ? s.view : "tt", sort: s.sort || "hang", fav: Array.isArray(s.fav) ? s.fav.filter((x) => typeof x === "string").slice(0, 200) : [],
  rec: Array.isArray(s.rec) ? s.rec.filter((x) => typeof x === "string").slice(0, 8) : [],
  tkp: s.tkp && typeof s.tkp === "object" ? Object.fromEntries(Object.entries(s.tkp).filter(([k, v]) => RD_PAGE[k] && typeof v === "string")) : {}}); } catch (_) {}
const rdSave = () => store.set("qbk_rd", JSON.stringify({view: RD.view, sort: RD.sort, tkp: RD.tkp, fav: RD.fav, rec: RD.rec}));
// token đang chọn của TỪNG trang (10/12/2026, chủ: tìm token ở trang này không làm trang khác đổi theo)
const tkCur = () => RD.tkp[RD.view] || "";
const tkSet = (v) => { RD.tkp = {...RD.tkp, [RD.view]: v}; };
// thẻ Gini lớn đầu tab Holder Flow (kiểu A1Radar)
function giniCard(t, D) {
  const H = D.holder || {}, why = giniWhy(D);
  if (why && rN(H.gini)) return `<section class="card"><div class="label">Gini · độ tập trung nguồn cung</div><p class="sub" style="margin:0">${esc(why)}.</p></section>`;
  const F = H.flow || {}, d = H.gini_7d;
  let h = "";
  h += `<section class="card"><div class="row"><div class="label" style="margin:0">Gini · độ tập trung nguồn cung</div>${F.nhan ? `<span class="chip ${F.nhan === "Tích luỹ" ? "dm-ok" : F.nhan === "Phân phối" ? "dm-bad" : "dm-wait"}">● ${esc(F.nhan)}</span>` : ""}</div>
    <div class="rdgbig"><b>${H.gini.toFixed(4)}</b><span class="sub"> / 1</span>${rN(d) ? "" : ` <span class="${giniDoi(d) ? rcls(-d) : "sub"}" style="font-size:15px;font-weight:700">${giniDoi(d) ? `${d < 0 ? "▼" : "▲"} ${Math.abs(d).toFixed(4)} 7 ngày` : "7 ngày không đổi"}</span>`}</div>
    ${bar(H.gini * 100, "#5b5bd6")}
    ${(H.gini_chuoi || []).length > 2 ? lineSpark(H.gini_chuoi.map((x) => x[1]), "#5b5bd6") : `<p class="sub" style="margin:4px 0 0">Biểu đồ Gini: chưa đủ lịch sử (cần ≥ 3 ngày ảnh chụp)</p>`}
    <div class="grid2" style="margin-top:8px"><div class="tile"><div class="k">Thay đổi 7 ngày</div><div class="v ${rcls(-H.gini_7d)}">${rN(H.gini_7d) ? "–" : (H.gini_7d > 0 ? "+" : "") + H.gini_7d.toFixed(4)}</div></div>
      <div class="tile"><div class="k">Thay đổi 30 ngày</div><div class="v ${rcls(-H.gini_30d)}">${rN(H.gini_30d) ? "–" : (H.gini_30d > 0 ? "+" : "") + H.gini_30d.toFixed(4)}</div></div>
      <div class="tile"><div class="k">Top ${Math.min(100, H.so_vi_top || 100)} ví giữ</div><div class="v">${rN(H.top100_pct) ? "–" : H.top100_pct.toFixed(1) + "%"}</div></div>
      <div class="tile"><div class="k">Số ví nắm giữ</div><div class="v">${rN(H.hc) ? "–" : Number(H.hc).toLocaleString("en-US")}</div></div></div>
    ${info("Gini luôn từ 0 (mọi ví bằng nhau) đến 1 (một ví giữ hết). Gần 1 = vài ví lớn quyết định giá (lên nhanh, xả mạnh). Quan trọng là XU HƯỚNG: Gini giảm = nguồn cung lan rộng (tốt); chỉ so Gini của cùng một token theo thời gian. Tính trên top 1000 ví + phần còn lại chia đều, nên thấp hơn một chút so với số đầy đủ.")}</section>`;
  return h;
}

// Gini (độ tập trung nguồn cung, top 1000 ví Ethereum): chip nhỏ, ô tóm tắt, lý do khi không có
function giniWhy(D) {
  const H = D && D.holder;
  if (!H) return "Coin chuỗi riêng (SOL, ADA, Sui…) – chưa có nguồn holder miễn phí";
  if (H.bo) return H.bo;
  if (H.chuoi === "Solana" && rN(H.gini)) return "Solana: không có số ví nắm giữ từ nguồn miễn phí nên không tính Gini";
  if (rN(H.gini) && H.ngay_anh && rN(H.hc)) return `${H.chuoi || "Chuỗi này"}: nguồn miễn phí không có số ví nắm giữ nên không tính Gini`;
  if (rN(H.gini) && (H.nguon || "").startsWith("Ethplorer")) return "Hôm nay chỉ lấy được 100 ví lớn nhất từ nguồn dự phòng nên không tính Gini";
  return rN(H.gini) ? "Đang gom ảnh chụp holder" : "";
}
const giniDoi = (d) => rN(d) || Math.abs(d) < 0.0005 ? "" : d < 0 ? "lan rộng" : "tập trung hơn";    // dưới 0,001 là không đổi
function giniChip(t) {
  if (rN(t.gini)) return "";
  const d = t.gini_7d, ar = rN(d) || !giniDoi(d) ? "" : d < 0 ? `<span class="ok">▼</span>` : `<span class="bad">▲</span>`;
  return `<span class="rdgi" title="Gini (độ tập trung) · ▼ = nguồn cung lan rộng 7 ngày">G ${t.gini.toFixed(3)}${ar}</span>`;
}
function giniTiles(D) {
  const H = (D && D.holder) || {}, why = giniWhy(D);
  if (why && rN(H.gini)) return `<div class="tile" style="grid-column:1/-1"><div class="k">Gini (độ tập trung)</div><div class="v" style="font-size:13px">– <span class="sub">${esc(why)}</span></div></div>`;
  const d = H.gini_7d;
  return `<div class="tile"><div class="k">Gini (độ tập trung)</div><div class="v">${H.gini.toFixed(4)}</div><div class="k ${giniDoi(d) ? rcls(-d) : ""}">${rN(d) ? "7 ngày: chưa đủ lịch sử" : `7 ngày ${d > 0 ? "+" : ""}${d.toFixed(4)} · ${giniDoi(d) || "không đổi"}`}</div></div>
    <div class="tile"><div class="k">Top ${Math.min(100, H.so_vi_top || 100)} ví giữ</div><div class="v">${rN(H.top100_pct) ? "–" : H.top100_pct.toFixed(1) + "%"}</div><div class="k">${rN(H.hc) ? "" : Number(H.hc).toLocaleString("en-US") + " ví nắm giữ"}</div></div>`;
}
// tab Token: ô tìm · xếp theo (1 ô chọn) · số phụ hiện theo cách xếp (bỏ lọc luật 09/12/2026, chủ duyệt)
const TK_XEP = [["hang", "Hạng vốn hoá"], ["gem", "Điểm GEM cao"], ["cex", "Điểm CEX cao"], ["mefi", "Điểm MEFI cao"],
                ["mfi", "Tiền vào bất thường 7 ngày"], ["c24", "Tăng mạnh 24h"], ["gini", "Ví tập trung (Gini cao)"], ["gini7", "Ví lan rộng (Gini giảm 7 ngày)"]];
const TK_KEY = {hang: (t) => t.hang, gem: (t) => -(t.diem.GEM ?? -1), cex: (t) => -(t.diem.CEX ?? -1), mefi: (t) => -(t.diem.MEFI ?? -1),
                mfi: (t) => -((t.mfi_dem || [])[1] ?? -1), c24: (t) => -(t.c24 ?? -999), gini: (t) => -(t.gini ?? -1), gini7: (t) => t.gini_7d ?? 9};
function tkRows() {                         // token theo ô tìm + cách xếp đang chọn
  const q = RD.q.trim().toLowerCase(), key = TK_KEY[RD.sort] || TK_KEY.hang;
  return RADAR.tokens.filter((t) => (!q || t.sym.toLowerCase().includes(q) || (t.ten || "").toLowerCase().includes(q)))
    .sort((a, b) => key(a) - key(b));
}

// không vẽ lại khi đang gõ ô tìm token (mất chữ); lần vẽ sau sẽ có số mới
function rdRender() { const a = document.activeElement; if (TAB === "radar" && !(a && (a.id === "rdQ" || (a.dataset && (a.dataset.rq || a.dataset.rpk))))) render(); }
// Bản chính (nhẹ) trước, chi tiết coin tải ngầm sau. Đang có bản cũ thì cứ hiện bản cũ, tải xong mới thay một lần.
function loadRadar(force) {
  if (RADAR_LOADING) return RADAR_LOADING;
  if (RADAR && !force) return Promise.resolve();
  RADAR_LOADING = (async () => {
    try {
      const r = await fetch("radar.enc.json", {cache: "no-cache"});
      if (!r.ok) throw new Error("Smart Money chưa có dữ liệu – lượt chạy đầu tiên chưa xong (chạy mỗi sáng từ 07:20 giờ VN).");
      const R = await decrypt(await r.json(), PASS);
      if (R.ct_ds) {                       // bản mới: chi tiết coin ở tệp riêng
        CT_SET = new Set(R.ct_ds);
        R.chi_tiet = CT && CT.id === R.ct_id ? CT.ct : {};
      } else {
        CT_SET = null;                     // bản cũ: chi tiết nằm sẵn trong tệp chính
        R.chi_tiet = R.chi_tiet || {};
      }
      RADAR = R; RADAR_ERR = null;
      liveApply();                         // bản mới vẫn là giá lúc gom số: phủ ngay giá trực tiếp đang có
    } catch (e) {                          // đã có bản cũ: giữ bản cũ, lần sau thử lại
      if (!RADAR) RADAR_ERR = e.name === "OperationError" ? "Không giải mã được dữ liệu Smart Money" : (e.message || String(e));
    }
    RADAR_LOADING = null;
    rdRender();
    if (RADAR) liveLoad(force);            // mở app / bấm ⟳: lấy giá trực tiếp
    if (RADAR && RADAR.ct_ds && !(CT && CT.id === RADAR.ct_id)) loadCT();
  })();
  return RADAR_LOADING;
}
function loadCT() {
  if (CT_LOADING) return CT_LOADING;
  CT_LOADING = (async () => {
    let again = false;
    try {
      const r = await fetch("radar_ct.enc.json", {cache: "no-cache"});
      if (!r.ok) throw new Error("Chưa có tệp chi tiết coin – thử tải lại sau ít phút.");
      const x = await decrypt(await r.json(), PASS);
      CT = {id: x.ct_id, ct: x.chi_tiet || {}}; CT_ERR = null;
      if (RADAR && RADAR.ct_id === CT.id) { RADAR.chi_tiet = CT.ct; CT_RETRY = 0; }
      else if (CT_RETRY++ < 2) again = true;      // tệp chính / chi tiết lệch lượt xuất: tải lại bản chính cho khớp
      else CT_ERR = "Chi tiết coin đang cập nhật – thử tải lại sau ít phút.";
    } catch (e) { CT_ERR = e.name === "OperationError" ? "Không giải mã được chi tiết coin" : (e.message || String(e)); }
    CT_LOADING = null;
    if (again) loadRadar(true); else rdRender();
  })();
  return CT_LOADING;
}
const hasCT = (s) => !!RADAR && (CT_SET ? CT_SET.has(s) : !!RADAR.chi_tiet[s]);   // coin có trang chi tiết
const ctOf = (s) => RADAR.chi_tiet[s];                                             // chi tiết đã tải (chưa thì undefined)
function ctWait() {
  if (CT_ERR) return `<section class="card"><p class="sub">${esc(CT_ERR)}</p><button class="btn ghost" data-rctre="1" style="width:100%">Thử tải lại</button></section>`;
  if (!CT_LOADING && !RADAR_LOADING && !(CT && CT.id === RADAR.ct_id)) loadCT();   // đã có đúng bản chi tiết thì không tải lại
  return `<section class="card"><div class="row" style="justify-content:flex-start;gap:10px"><div class="spin"></div><b>Đang tải chi tiết coin…</b></div></section>`;
}

// ---------- giá trực tiếp (10/12/2026, chủ duyệt): mở app · bấm ⟳ · 2 phút một lần khi đang xem Smart Money ----------
// Điểm tín hiệu vẫn chốt theo nến ngày (giống A1Radar "cập nhật hằng ngày"); chỉ giá, % thay đổi, vốn hoá, khối lượng lấy ngay trên máy.
// Binance spot (mọi token theo dõi đều có cặp USDT): giá + % 24h · CoinGecko top 250: % 7 / 30 ngày, vốn hoá, khối lượng 24h.
let LIVE = {luc: 0, thu: 0, bn: {}, cg: null, bnOk: false, cgOk: false, err: null, coCap: null}, LIVE_LOAD = null;   // coCap: cặp còn giao dịch (biết sau 1 lần lấy toàn bộ)
const LIVE_GAP = 2 * 60e3, LIVE_BN = "https://data-api.binance.vision/api/v3/ticker/24hr";
function liveBnRows(xs) {                  // ticker MINI → {cặp: {gia, c24}}
  const m = {};
  (Array.isArray(xs) ? xs : []).forEach((x) => {
    if (!x) return;
    const g = +x.lastPrice, o = +x.openPrice;          // cặp ngừng giao dịch vẫn trả số cũ: bỏ nếu lần khớp cuối quá 1 giờ
    if (x.symbol && g > 0 && +x.closeTime > Date.now() - 3600e3) m[x.symbol] = {gia: g, c24: o > 0 ? (g / o - 1) * 100 : null};
  });
  return m;
}
async function liveBn(pairs) {
  const m = {};
  let loi = false;
  for (let i = 0; i < pairs.length; i += 100) {          // một cặp đã huỷ niêm yết làm cả nhóm lỗi → lấy toàn bộ một lần
    const r = await fetch(`${LIVE_BN}?type=MINI&symbols=${encodeURIComponent(JSON.stringify(pairs.slice(i, i + 100)))}`);
    if (!r.ok) { loi = true; break; }
    Object.assign(m, liveBnRows(await r.json()));
  }
  if (loi) {
    const r = await fetch(`${LIVE_BN}?type=MINI`);
    if (!r.ok) throw new Error("Binance trả lỗi " + r.status);
    const all = liveBnRows(await r.json());
    LIVE.coCap = new Set(Object.keys(all));            // lần sau bỏ luôn cặp đã huỷ, khỏi tải lại cả sàn
    pairs.forEach((p) => { if (all[p]) m[p] = all[p]; });
  }
  return m;
}
async function liveCg() {
  const r = await fetch("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1&price_change_percentage=24h,7d,30d");
  if (!r.ok) throw new Error("CoinGecko trả lỗi " + r.status);
  const byId = {}, bySym = {};
  (await r.json()).forEach((c) => {
    if (!c || !c.id || !c.symbol) return;
    const x = {id: c.id, sym: c.symbol.toUpperCase(), hang: c.market_cap_rank, gia: c.current_price, mcap: c.market_cap, vol: c.total_volume,
               c24: c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h,
               c7: c.price_change_percentage_7d_in_currency, c30: c.price_change_percentage_30d_in_currency};
    byId[x.id] = x; (bySym[x.sym] = bySym[x.sym] || []).push(x);
  });
  return {byId, bySym};
}
function liveCgOf(t) {                     // token ↔ CoinGecko: theo id (bản xuất từ 10/12/2026), bản cũ thì theo mã + hạng gần nhất
  const C = LIVE.cg;
  if (!C) return null;
  if (t.id) return C.byId[t.id] || null;
  const xs = C.bySym[t.sym] || [];
  return xs.slice().sort((a, b) => Math.abs((a.hang || 9999) - t.hang) - Math.abs((b.hang || 9999) - t.hang))[0] || null;
}
function liveApply() {                     // phủ số trực tiếp lên bảng token (điểm tín hiệu giữ nguyên)
  if (!RADAR || !LIVE.luc) return;
  const put = (t, k, v) => { if (!rN(v)) t[k] = +v; };
  RADAR.tokens.forEach((t) => {
    const b = LIVE.bn[t.sym + "USDT"], c = liveCgOf(t);
    if (c) { put(t, "c7", c.c7); put(t, "c30", c.c30); put(t, "mcap", c.mcap); put(t, "vol", c.vol); if (!b) { put(t, "gia", c.gia); put(t, "c24", c.c24); } }
    if (b) { put(t, "gia", b.gia); put(t, "c24", b.c24); }
  });
  const btc = RADAR.tokens.find((t) => t.sym === "BTC"), T = RADAR.tt;
  if (btc && T && T.btc) { T.btc.gia = btc.gia; T.btc.c24 = btc.c24; }
}
function liveLoad(force) {
  if (!RADAR || LIVE_LOAD) return LIVE_LOAD;
  if (Date.now() - LIVE.thu < (LIVE.err ? (force ? 0 : 30e3) : force ? 15e3 : LIVE_GAP)) return Promise.resolve();   // lần trước lỗi: bấm ⟳ là thử lại ngay
  LIVE.thu = Date.now();
  const pairs = [...new Set(RADAR.tokens.map((t) => t.sym + "USDT"))].filter((s) => /^[A-Z0-9]+$/.test(s) && (!LIVE.coCap || LIVE.coCap.has(s)));
  LIVE_LOAD = Promise.allSettled([liveBn(pairs), liveCg()]).then(([b, c]) => {
    if (b.status === "fulfilled" && Object.keys(b.value).length) { LIVE.bn = b.value; LIVE.bnOk = true; } else { LIVE.bn = {}; LIVE.bnOk = false; }   // Binance lỗi: giá theo CoinGecko
    if (c.status === "fulfilled") { LIVE.cg = c.value; LIVE.cgOk = true; } else LIVE.cgOk = false;
    const loi = [b, c].filter((x) => x.status === "rejected").map((x) => { const m = (x.reason && x.reason.message) || "";
      return /^(Binance|CoinGecko) /.test(m) ? m : `${x === b ? "Binance" : "CoinGecko"}: mất mạng hoặc bị chặn`; });
    LIVE.err = loi.length ? loi.join(" · ") : null;
    if (LIVE.bnOk || LIVE.cgOk) LIVE.luc = Date.now();
    liveApply();
  }).finally(() => { LIVE_LOAD = null; rdRender(); });
  rdRender();                              // hiện "đang lấy giá mới…"
  return LIVE_LOAD;
}
const hhmm = (ms) => new Date(ms).toLocaleTimeString("vi-VN", {hour: "2-digit", minute: "2-digit"});
function ttCuLine() {                      // bước thị trường hôm nay lỗi: số thị trường đang là của lần gom trước
  if (!RADAR || !RADAR.tt_cu) return "";
  const t = new Date(RADAR.tt_cu), luc = isNaN(t) ? esc(RADAR.tt_cu) : t.toLocaleString("vi-VN", {hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit"});
  return `<p class="sub bad rdlive">⚠️ Sáng nay chưa lấy được số thị trường (CoinGecko / DefiLlama lỗi): khối lượng các sàn, vốn hoá, ngành, mở khoá đang là số lúc <b>${luc}</b>. Hệ thống tự thử lấy lại ở các lượt sau trong ngày.</p>`;
}
function liveLine() {                      // một dòng đầu mỗi trang: giá lấy lúc nào · điểm chốt nến ngày nào
  return liveLine0() + ttCuLine();
}
function liveLine0() {
  const nen = `điểm tín hiệu chốt nến ngày ${esc(fDate(RADAR.ngay_nen || RADAR.ngay))}`;
  const dang = LIVE_LOAD ? ` · <span class="spin" style="width:10px;height:10px;display:inline-block;vertical-align:-1px"></span> đang lấy giá mới…` : "";
  if (!LIVE.luc) return `<p class="sub rdlive">${LIVE.err ? `⚠️ Chưa lấy được giá trực tiếp (${esc(LIVE.err)}) – giá đang là lúc gom số sáng nay` : "Giá: đang lấy trực tiếp…"} · ${nen}${dang}</p>`;
  const thieu = !LIVE.bnOk ? " (Binance lỗi, giá theo CoinGecko)" : !LIVE.cgOk ? " (CoinGecko lỗi lần này: % 7 / 30 ngày, vốn hoá, khối lượng chưa cập nhật)" : "";
  return `<p class="sub rdlive">⚡ Giá trực tiếp lúc <b>${hhmm(LIVE.luc)}</b>${thieu} · ${nen}${dang}</p>`;
}
setInterval(() => { if (PASS && RADAR && TAB === "radar" && document.visibilityState === "visible") liveLoad(); }, 30e3);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && PASS && RADAR) liveLoad(); });

// ---------- định dạng ----------
const rN = (x) => x === null || x === undefined || Number.isNaN(+x);
function fUsd(x, d = 2) {
  if (rN(x)) return "–";
  const a = Math.abs(x), s = x < 0 ? "−" : "";   // dấu trừ "−" như A1Radar (không dùng gạch nối "-")
  if (a >= 1e12) return s + "$" + (a / 1e12).toFixed(d) + "T";
  if (a >= 1e9) return s + "$" + (a / 1e9).toFixed(d) + "B";
  if (a >= 1e6) return s + "$" + (a / 1e6).toFixed(d) + "M";
  if (a >= 1e3) return s + "$" + (a / 1e3).toFixed(1) + "K";
  return s + "$" + a.toFixed(0);
}
function fAmt(x) {                       // số lượng token: chỉ ghi dấu "−" khi âm; cần dấu "+" thì dùng fAmtS
  if (rN(x)) return "–";
  const a = Math.abs(x), s = x < 0 ? "−" : "";
  if (a >= 1e9) return s + (a / 1e9).toFixed(2) + "B";
  if (a >= 1e6) return s + (a / 1e6).toFixed(2) + "M";
  if (a >= 1e3) return s + (a / 1e3).toFixed(1) + "K";
  return a ? s + a.toFixed(a >= 10 ? 0 : 2) : "0";
}
const fAmtS = (x) => rN(x) ? "–" : (x > 0 ? "+" : x < 0 ? "−" : "") + fAmt(Math.abs(x));   // thay đổi (gom / xả): luôn có dấu
function fPx(x) {
  if (rN(x)) return "–";
  const a = Math.abs(x);
  const d = a >= 1000 ? 2 : a >= 1 ? 4 : a >= 0.01 ? 5 : 8;
  return "$" + Number(x).toLocaleString("en-US", {maximumFractionDigits: d, minimumFractionDigits: a >= 1000 ? 2 : 0});
}
function fPct(x, d = 2) { if (rN(x)) return "–"; const r = Number(x).toFixed(d); return +r === 0 ? (0).toFixed(d) + "%" : (x > 0 ? "+" : "") + r.replace("-", "−") + "%"; }   // −0.004 → "0.00%", không "-0.00%"
const rcls = (x) => rN(x) || x === 0 ? "" : x > 0 ? "ok" : "bad";
// số âm in bằng gạch nối "-" (toFixed) → dấu trừ "−" như A1Radar; chỉ sửa chữ hiển thị (không đụng thuộc tính, ô nhập),
// chỉ khi "-" đứng đầu hoặc sau khoảng trắng / ngoặc / dấu chấm giữa và ngay trước chữ số hoặc "$" (ngày 2026-12-14 giữ nguyên)
function rdDau(el) {
  if (!el) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {acceptNode: (n) => /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
  for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.includes("-")) n.nodeValue = n.nodeValue.replace(/(^|[\s(·:≈])-(?=[$\d])/g, "$1−");
}
const rsc = (x) => rN(x) ? "–" : Math.round(x);
const STATE_VN = {"Pump & Dump": "Bơm rồi xả", "Bleeding": "Chảy máu", "Momentum Expansion": "Tăng tốc mạnh",
  "Early Breakout": "Vừa phá vỡ", "Steady Uptrend": "Tăng đều", "Stealth Accumulation": "Tích luỹ ngầm", "Overheated": "Quá nóng", "Neutral": "Trung tính"};
const STATE_ICON = {"Pump & Dump": "🎢", "Bleeding": "🩸", "Momentum Expansion": "🚀", "Early Breakout": "⚡",
  "Steady Uptrend": "📈", "Stealth Accumulation": "🧲", "Overheated": "🔥", "Neutral": "⚖️"};
const SCORE_INFO = {
  CEX: "Khối lượng giao dịch 7 ngày trên sàn so với chính token 180 ngày (tiền vào sàn)",
  HLD: "Top 100 ví thường (bỏ ví sàn / hợp đồng) gom hay xả 7 và 30 ngày + Gini đang giảm hay tăng",
  MEFI: "Trung bình Bullish, Accumulation, Sustainable và (100 − High Risk)",
  BAND: "Giá so với Realized Price (giá vốn on-chain thật nếu có, chưa có thì giá mua TB 365 ngày – xem thẻ Smart Bands): 0 khi giá ≥ Realized, 100 khi giá ≤ Diamond (20% Realized) – cao = rẻ",
  CLUS: "Trong các cụm ví phối hợp 7 ngày: phần mua chiếm bao nhiêu",
  UNLK: "Lượng token sắp mở khoá / phát hành 30 ngày theo lịch DefiLlama (ít = điểm cao; coin DefiLlama không có lịch thì để trống)",
  ELITE: "Strategic Capital Score: sức tích luỹ của nhóm ví lớn giữ dài hạn (top 100 ví thường) và dòng 30 ngày của ví quỹ / MM có nhãn",
};
const COH = () => (RADAR && RADAR.cohort) || ["Top 1–100", "101–200", "201–500", "501–1000"];   // 4 nhóm theo tài liệu A1Radar
function scoreColor(v) { return rN(v) ? "#c3ccd6" : v >= 60 ? "#0a7f57" : v >= 40 ? "#e08a00" : "#b4271d"; }
function logo(img, sym, size = 32) {
  const s = esc((sym || "?").slice(0, 3));
  return img ? `<img class="rdlogo" src="${esc(img)}" alt="" width="${size}" height="${size}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'rdlogo ph',textContent:'${s}'}))">`
             : `<span class="rdlogo ph" style="width:${size}px;height:${size}px">${s}</span>`;
}
function bar(v, color) { const w = rN(v) ? 0 : Math.max(0, Math.min(100, v)); return `<div class="rdbar"><i style="width:${w}%;background:${color || scoreColor(v)}"></i></div>`; }
function seg(name, cur, opts) {
  return `<div class="rdseg" role="group">${opts.map(([v, t]) => `<button data-rset="${name}" data-rval="${esc(v)}" class="${String(cur) === String(v) ? "on" : ""}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join("")}</div>`;
}
function info(t) { return `<div class="sub" style="margin-top:6px">${t}</div>`; }

// ---------- view chính ----------
function viewRadar() {
  if (!RADAR) {
    if (!RADAR_ERR) loadRadar();
    return RADAR_ERR ? `<section class="card"><div class="label">Smart Money</div><p class="sub">${esc(RADAR_ERR)}</p><button class="btn ghost" data-rreload="1" style="width:100%">Thử tải lại</button></section>`
      : `<section class="card"><div class="row" style="justify-content:flex-start;gap:10px"><div class="spin"></div><b>Đang tải dữ liệu Smart Money…</b></div></section>`;
  }
  const G = RADAR.dang_gom, BUOC_VN = {nhan: "đọc nhãn ví", thi_truong: "lấy số liệu thị trường", token: "tính chỉ số token",
                                       nganh: "lấy danh mục ngành", holder: "chụp holder",
                                       ca_map: "lấy vị thế cá voi Hyperliquid", dong_tien: "lọc coin theo dòng tiền"};
  const buoc = G ? esc(BUOC_VN[G.buoc] || G.buoc || "") + (G.buoc === "token" && G.tong ? ` ${G.vt}/${G.tong} token` : "") : "";
  // ngày mới đang gom: vẫn hiện bản ĐỦ gần nhất, gom xong mới đổi cả bản; chỉ lần chạy đầu tiên mới có bản tạm
  const gom = !G ? "" : G.ngay && G.ngay !== RADAR.ngay
    ? note(`Đang cập nhật số liệu mới (${buoc}). Đang hiện bản đủ gần nhất – dữ liệu ngày ${esc(fDate(RADAR.ngay_nen || RADAR.ngay))}; gom xong app tự đổi.`)
    : `<div class="banner">Smart Money đang gom dữ liệu lần đầu (${buoc}). Đang hiện bản tạm; số liệu đủ dần sau các lượt chạy.</div>`;
  const pop = RD.pop ? livePop(RD.pop) : "";       // coin theo dõi đi thẳng trang coin (goCoin); thẻ nổi chỉ còn cho coin ngoài danh sách
  if (RD.sym && hasCT(RD.sym)) return gom + liveLine() + (ctOf(RD.sym) ? viewToken(RD.sym) : backBtn() + tkFind() + ctWait()) + pop;
  const v = RD_PAGE[RD.view] ? RD.view : "tt", P = RD_PAGE[v], grp = RD_MENU.find(([g]) => g === P.g);
  let h = `<div class="rdnav"><button class="rdmbtn" data-rmenu="1" aria-expanded="${RD.menu}"><span aria-hidden="true">☰</span> Mục</button>
    <div class="rdnavt"><span class="sub">${esc(P.g)} · ${esc(P.en)}</span><b>${esc(P.n)}</b></div></div>`;
  if (RD.menu) h += `<div class="rdmenu">${RD_MENU.map(([g, ps]) => `<div class="label">${esc(g)}</div><div class="rdmg">${ps.map(([k, n]) =>
    `<button data-rview="${k}" class="${v === k ? "on" : ""}" aria-pressed="${v === k}">${esc(n)}<small>${esc(RD_PAGE[k].en)}</small></button>`).join("")}</div>`).join("")}</div>`;
  else h += `<div class="rdtabs rdtt rdsub">${grp[1].map(([k, n]) => `<button data-rview="${k}" class="${v === k ? "on" : ""}" aria-pressed="${v === k}">${esc(n)}</button>`).join("")}</div>`;
  h += gom + liveLine() + tkFind();
  const PG = {tt: viewTT, bub: viewBub, kl: viewKL, sanvol: viewSanVol, unlock: viewUnlock, nganh: viewTS, ct: viewCT, ur: viewUR, vmd: viewVMD,
              acc: viewAcc, dssi: viewDSSI, elite: viewElite, mm: viewMM, nbr: viewNBR, dnof: viewDNOF, hf: viewHF, clus: viewClus, hm: viewHM,
              perp: viewPerp, gem: viewGem, mefi: viewMefi, sm: viewSM, nh: viewNH, sp: viewSP, token: viewTH};
  h += PG[v]();
  h += `<p class="sub" style="text-align:center;margin:16px 0 4px">Smart Money · dữ liệu ngày ${esc(fDate(RADAR.ngay_nen || RADAR.ngay))} · công thức tự tính theo mô tả A1Radar, chỉ tham khảo, chưa kiểm định lợi thế</p>`;
  return h + pop;
}

// thẻ coin nổi (bấm coin ở tab Ngành): thông tin chính + ngành + biểu đồ dòng tiền & giá, nút xem đầy đủ
// thẻ coin NGOÀI danh sách theo dõi (bấm ở Top movers / Bubbles / Trading Volume): số trực tiếp, không bịa tín hiệu
function liveRow(sym) {
  const a = BUB && BUB.rows ? BUB.rows.filter((r) => r.sym === sym).sort((x, y) => (x.hang || 9e9) - (y.hang || 9e9))[0] : null;
  const k = KLV && KLV.rows ? KLV.rows.find((r) => r.sym === sym) : null;
  return a || k ? {...(k || {}), ...(a || {}), net: k} : null;
}
function livePop(sym) {
  const r = liveRow(sym), p = (r && r.p) || {}, N = r && r.net;
  if (!r) return "";
  const pc = (k, n) => `<div class="tile"><div class="k">${n}</div><div class="v ${rcls(p[k])}">${fPct(p[k], 2)}</div></div>`;
  return `<div class="rdpop-bg" data-rpopx="1"><div class="rdpop" role="dialog" aria-modal="true" aria-label="${esc(r.ten || sym)}">
    <div class="row" style="align-items:flex-start"><div class="rdl">${logo(r.img, sym, 40)}<div><div style="font-size:17px"><b>${esc(r.ten || sym)}</b></div>
      <div class="sub">${esc(sym)}${r.hang ? ` · hạng #${r.hang}` : ""}</div></div></div>
      <button class="icon-btn" data-rpopx="1" aria-label="Đóng" style="width:38px;height:38px;flex:none">✕</button></div>
    <div class="grid2" style="margin-top:10px"><div class="tile"><div class="k">Giá</div><div class="v">${fPx(r.gia)}</div></div>
      <div class="tile"><div class="k">Vốn hoá</div><div class="v">${fUsd(r.mcap)}</div></div>
      <div class="tile"><div class="k">Khối lượng 24h</div><div class="v">${fUsd(r.vol)}</div></div>${pc("15m", "15 phút")}
      ${pc("1h", "1 giờ")}${pc("1d", "24 giờ")}${pc("1w", "7 ngày")}${pc("1m", "30 ngày")}</div>
    ${N ? `<div class="label" style="margin:10px 0 4px">Mua ròng Binance spot (USDT)</div><div class="grid3"><div class="tile"><div class="k">1D</div><div class="v">${signed(N.net1, fUsd)}</div></div>
      <div class="tile"><div class="k">7D</div><div class="v">${signed(N.net7, fUsd)}</div></div><div class="tile"><div class="k">30D</div><div class="v">${signed(N.net30, fUsd)}</div></div></div>` : ""}
    <p class="sub" style="margin:8px 0">${esc(sym)} chưa nằm trong danh sách Smart Money theo dõi nên chưa có tín hiệu, dòng tiền ví và trang chi tiết. Số trên lấy trực tiếp từ CoinGecko${N ? " và nến ngày Binance" : ""}.</p>
    ${r.id ? `<button class="btn" data-rgem="${esc(r.id)}" style="width:100%">Xem ở Gem Radar ›</button>` : ""}</div></div>`;
}

function gauge(v) {
  const x = rN(v) ? 0 : Math.max(0, Math.min(100, v));
  const a = Math.PI * (1 - x / 100), cx = 110, cy = 100, r = 80;
  const px = cx + r * Math.cos(a), py = cy - r * Math.sin(a);
  const arc = (from, to, col) => {
    const a1 = Math.PI * (1 - from / 100), a2 = Math.PI * (1 - to / 100);
    return `<path d="M${cx + r * Math.cos(a1)},${cy - r * Math.sin(a1)} A${r},${r} 0 0 1 ${cx + r * Math.cos(a2)},${cy - r * Math.sin(a2)}" stroke="${col}" stroke-width="14" fill="none" stroke-linecap="butt"/>`;
  };
  return `<svg viewBox="0 0 220 112" class="rdgauge" role="img" aria-label="Nhiệt thị trường ${rsc(v)} trên 100">
    ${arc(0, 25, "#5b8def")}${arc(25, 45, "#3fb6a8")}${arc(45, 60, "#9bc53d")}${arc(60, 75, "#f2a33a")}${arc(75, 100, "#e0533d")}
    <circle cx="${px}" cy="${py}" r="9" fill="#fff" stroke="#0d1b2a" stroke-width="3"/></svg>`;
}

// ---------- Bảng điều khiển (kiểu A1Radar): thị trường · ngành / hệ nổi bật · dòng tiền nóng · ETF · sàn · luật ----------
const nhomOf = (nh) => (RADAR.nganh || []).filter((s) => (s.nhom || "nganh") === nh);
const tienKey = (s) => [-(s.s1 || 0), -(s.s7 || 0), -(s.kl_x || 0)];
function cmpKey(a, b) { const x = tienKey(a), y = tienKey(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }
// Nhóm ngành nổi bật (Bảng điều khiển A1Radar): 5 nhóm tăng giá mạnh nhất 1D, gồm cả ngành lẫn hệ sinh thái
function nganhNoiBat() {
  const k = RD.nbR === "7d" ? "c7" : "c24", rows = (RADAR.nganh || []).filter((s) => !rN(s[k]) && s.so_td >= 3).sort((a, b) => b[k] - a[k]).slice(0, 5);   // dưới 3 coin theo dõi: không đại diện nhóm
  if (!rows.length) return "";
  return `<section class="card"><div class="row"><div class="label" style="margin:0">Nhóm ngành nổi bật</div>${seg("nbR", RD.nbR === "7d" ? "7d" : "1d", [["1d", "1D"], ["7d", "7D"]])}</div>
    ${rows.map((r) => `<button class="rdnb" data-rgo="${esc(r.id)}"><span class="rdnbn"><b>${esc(r.ten)}</b><span class="sub">${r.so_td} token</span></span><b class="${rcls(r[k])}">${fPct(r[k], 1)}</b></button>`).join("")}
    <button class="btn ghost" data-rview="nganh" style="width:100%;margin-top:6px">Trending Sectors →</button></section>`;
}
function hotCard() {
  const xs = (RADAR.nong || []).slice(0, 10);
  if (!xs.length) return "";
  return `<section class="card"><div class="row"><div class="label" style="margin:0">Tìm kiếm nóng · dòng tiền</div><span class="sub">24h · mua ròng Binance spot</span></div>
    <div class="rdhot">${xs.map((x) => { const tk = RADAR.tokens.find((t) => t.sym === x.sym);
      return `<button class="rdhc ${x.net1 >= 0 ? "in" : "out"}" data-rpop="${esc(x.sym)}">${tk ? logo(tk.img, x.sym, 22) : ""}<b>${esc(x.sym)}</b><span>${x.net1 >= 0 ? "+" : "−"}${fUsd(Math.abs(x.net1), 2).replace("-", "")}</span></button>`; }).join("")}</div>
    <button class="btn ghost" data-rview="kl" style="width:100%;margin-top:8px">Trading Volume Overview →</button>
    ${info("Tiền mua chủ động trừ bán chủ động trên Binance spot hôm qua (USD), 10 token lớn nhất theo độ lớn. Xanh = tiền vào, đỏ = tiền ra. Bấm coin để xem.")}</section>`;
}
const ETF_THU_TU = ["BTC", "ETH", "BNB", "XRP", "SOL", "ZEC", "HYPE", "LINK", "DOGE", "LTC", "AVAX"];
function etfCard() {
  const E = RADAR.etf;
  if (!E) return "";
  const ds = ETF_THU_TU.filter((a) => (E[a] || []).length);
  if (!ds.length) return "";
  const lastOf = (x) => E[x][E[x].length - 1], ngay = ds.map((x) => lastOf(x)[0]).sort().pop();
  const tam = (d) => !!E.tam_tu && d >= E.tam_tu, nhanTam = ` <span class="chip dm-wait" title="Lúc lấy số các quỹ chưa báo đủ – số đủ sau nửa đêm New York (11–12 giờ trưa VN)">tạm</span>`;
  const tl = E.luc ? new Date(E.luc) : null,          // giờ lấy số ETF gần nhất (giờ máy, thường là giờ VN)
        luc = tl && !isNaN(tl) ? tl.toLocaleString("vi-VN", {hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit"}) : "";
  const m = (v) => `<span class="${rcls(v)}" style="white-space:nowrap">${v > 0 ? "+" : v < 0 ? "−" : ""}${fUsd(Math.abs(v) * 1e6)}</span>`;
  // bảng "Dòng tiền ETF hôm nay" (kiểu bản tin A1Academy): mỗi ETF một dòng, chấm xanh / đỏ / xám
  let h = `<section class="card"><div class="row"><div class="label" style="margin:0">Dòng tiền ETF · phiên ${esc(fDate(ngay))}${tam(ngay) ? nhanTam : ""}</div><span class="sub">triệu USD</span></div>
    ${ds.map((x) => { const [d, v] = lastOf(x), cu = d !== ngay;
      return `<button class="rdetf ${RD.etf === x ? "on" : ""}" data-rset="etf" data-rval="${x}"><i class="${v > 0 ? "in" : v < 0 ? "out" : ""}"></i><b>$${x}</b>
        <span>${v > 0 ? "+" : ""}${(v || 0).toFixed(1)} triệu USD${cu ? ` <span class="sub">(phiên ${esc(fDate(d).slice(0, 5))})</span>` : ""}${tam(d) ? nhanTam : ""}</span></button>`; }).join("")}`;
  const a = ds.includes(RD.etf) ? RD.etf : ds[0], rows = E[a].slice(-90), n = rows.length, last = rows[n - 1];
  const sum = (k) => rows.slice(-k).reduce((x, r) => x + (r[1] || 0), 0);
  const W = 600, H = 170, mx = Math.max(...rows.map((r) => Math.abs(r[1] || 0)), 1), bw = W / n, mid = H / 2;
  let svg = `<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--line)"/>`;
  rows.forEach((r, i) => {
    const v = r[1] || 0, hh = Math.abs(v) / mx * (mid - 6);
    svg += `<rect x="${(i * bw + bw * 0.15).toFixed(1)}" y="${(v >= 0 ? mid - hh : mid).toFixed(1)}" width="${Math.max(bw * 0.7, 1).toFixed(1)}" height="${Math.max(hh, 0.5).toFixed(1)}" fill="${v >= 0 ? "#16a34a" : "#dc2626"}"/>`;
    svg += `<rect x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" fill="transparent" data-tip="${esc(r[0])} · ${v > 0 ? "Vào" : v < 0 ? "Ra" : "Không đổi"} ${esc(fUsd(Math.abs(v) * 1e6))}"/>`;
  });
  h += `<div class="row" style="margin-top:12px;align-items:flex-end"><div><div class="sub">$${esc(a)} ETF · ${n} phiên gần nhất</div><div class="big">${m(last[1] || 0)}${tam(last[0]) ? nhanTam : ""}</div></div>
      <div style="text-align:right"><div class="chip">7 phiên ${m(sum(7))}</div> <div class="chip">30 phiên ${m(sum(30))}</div></div></div>
    ${chartWrap(`<svg viewBox="0 0 ${W} ${H + 14}" class="rdsvg" role="img" aria-label="Dòng tiền ETF ${esc(a)}">${svg}<line class="rdx" x1="0" x2="0" y1="0" y2="${H}" stroke="#0d1b2a" stroke-dasharray="3 3" visibility="hidden"/>
      <text x="2" y="${H + 12}" class="rdax">${esc(rows[0][0].slice(5))}</text><text x="${W - 2}" y="${H + 12}" class="rdax" text-anchor="end">${esc(last[0].slice(5))}</text></svg>`)}
    ${info(`Dòng tiền ròng vào / ra các quỹ ETF spot tại Mỹ theo phiên (phiên ngày ${esc(fDate(ngay))} giờ Mỹ = sáng hôm sau giờ VN). Chữ "tạm": lúc lấy số chưa qua nửa đêm New York (11–12 giờ trưa VN), các quỹ còn báo số dần nên số có thể đổi. Bấm một dòng để xem biểu đồ. Nguồn: ${esc([...new Set(ds.map((x) => (E.nguon || {})[x]).filter(Boolean))].join(", "))}${luc ? ` · lấy số lúc ${esc(luc)} (tự lấy lại nhiều lần trong ngày)` : ""}.`)}</section>`;
  return h;
}
function viewTT() {
  const T = RADAR.tt, H = T.heat || {}, F = T.fng || {}, K = T.kl || {}, D = T.dem || {};
  const dh = !rN(H.nay) && !rN(H.hom_qua) ? H.nay - H.hom_qua : null;
  let h = `<section class="card"><div class="label">Tổng quan thị trường</div>
    <div class="sub">Tổng khối lượng giao dịch · 24h</div>
    <div class="row" style="align-items:center"><div class="big" style="font-size:30px">${fUsd(K.tong)}</div>${rN(K.tong_1d_pct) ? "" : `<span class="chip ${K.tong_1d_pct >= 0 ? "dm-ok" : "dm-bad"}">${K.tong_1d_pct >= 0 ? "▲" : "▼"} ${Math.abs(K.tong_1d_pct).toFixed(1)}%</span>`}</div>
    <div class="rdheatbox"><div class="row"><div><div class="sub">Nhiệt thị trường</div><div class="big">${rsc(H.nay)}<span class="sub" style="font-size:14px"> /100</span></div></div><span class="chip rdheat">${esc(H.nhan || "–")}</span></div>
      ${gauge(H.nay)}
      <div class="sub" style="text-align:center;margin-top:-6px">${dh === null ? "" : (dh >= 0 ? "Nóng lên " : "Nguội đi ") + Math.abs(dh).toFixed(1) + " so với hôm qua"}</div>
      <div class="grid2" style="margin-top:8px"><div class="tile"><div class="k">7 ngày trước</div><div class="v">${rsc(H.d7)}</div></div><div class="tile"><div class="k">30 ngày trước</div><div class="v">${rsc(H.d30)}</div></div></div></div>
    <div class="grid2" style="margin-top:10px">
      <div class="tile rdbl"><div class="k">Spot 24h</div><div class="v">${fUsd(K.spot)}</div></div>
      <div class="tile rdbl"><div class="k">Phái sinh 24h</div><div class="v">${fUsd((K.fut || 0) + (K.perp || 0) || null)}</div><div class="k">Futures + Perps</div></div>
      <div class="tile rdbl"><div class="k">DEX 24h</div><div class="v">${fUsd(K.dex)}</div></div>
      <div class="tile rdbl"><div class="k">Khối lượng giao dịch so với 7 ngày trước</div><div class="v ${rcls(K.vs_7d_pct)}">${fPct(K.vs_7d_pct, 1)}</div></div></div>
    <div class="chips" style="margin-top:10px">
      <span class="chip">Fear & Greed <b>${F.nay ?? "–"}</b> ${esc(F.nhan || "")}</span>
      <span class="chip">BTC <b>${fPx(T.btc && T.btc.gia)}</b> <span class="${rcls(T.btc && T.btc.c24)}">${fPct(T.btc && T.btc.c24, 1)}</span></span>
      <span class="chip">Vốn hoá <b>${fUsd((T.mcap || {}).tong)}</b> · BTC.D ${rN((T.mcap || {}).btc_dom) ? "–" : T.mcap.btc_dom.toFixed(1) + "%"}</span>
      <span class="chip">Stablecoin <b>${fUsd((T.stable || {}).tong)}</b> 30 ngày${(T.stable || {}).ngay ? ` (đến ${esc(fDate(T.stable.ngay))})` : ""} <span class="${rcls((T.stable || {}).c30)}">${fPct((T.stable || {}).c30, 1)}</span></span>
      <span class="chip">OI phái sinh <b>${fUsd(K.oi)}</b></span></div></section>`;
  h += locCard();
  h += sanMini() + moversMini() + etfCard() + nganhNoiBat() + hotCard();
  return h;
}

const SAN_COL = ["#f0b90b", "#5b6b7b", "#3b82f6", "#7c4dcc", "#0a9396", "#e0533d"];
function stackBars(S, btc) {
  const W = 600, Hh = 200, pad = 6, n = S.ngay.length, bw = (W - pad * 2) / n;
  const tot = S.ngay.map((_, i) => S.ds.reduce((a, s) => a + (s.v[i] || 0), 0));
  const mx = Math.max(...tot, 1);
  let bars = "";
  S.ngay.forEach((d, i) => {
    let y = Hh;
    S.ds.forEach((s, k) => {
      const hh = (s.v[i] || 0) / mx * (Hh - 14);
      y -= hh;
      bars += `<rect x="${pad + i * bw + 1}" y="${y.toFixed(1)}" width="${Math.max(bw - 2, 1).toFixed(1)}" height="${hh.toFixed(1)}" fill="${SAN_COL[k % SAN_COL.length]}"><title>${esc(s.ten)} ${esc(d)}: ${fUsd(s.v[i])}</title></rect>`;
    });
  });
  let line = "";
  if (btc && btc.filter((x) => x).length > 2) {
    const b = btc.map((x) => x || null), lo = Math.min(...b.filter(Boolean)), hi = Math.max(...b.filter(Boolean));
    const pts = b.map((x, i) => x ? `${(pad + i * bw + bw / 2).toFixed(1)},${(10 + (1 - (x - lo) / ((hi - lo) || 1)) * (Hh - 40)).toFixed(1)}` : null).filter(Boolean);
    line = `<polyline points="${pts.join(" ")}" fill="none" stroke="#e8743b" stroke-width="2.5"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${Hh + 18}" class="rdsvg" role="img" aria-label="Khối lượng theo sàn 30 ngày">${bars}${line}
    <text x="${pad}" y="${Hh + 14}" class="rdax">${esc(S.ngay[0].slice(5))}</text><text x="${W - pad}" y="${Hh + 14}" class="rdax" text-anchor="end">${esc(S.ngay[n - 1].slice(5))}</text>
    <text x="${pad}" y="12" class="rdax">${fUsd(mx, 1)}</text></svg>
    <div class="legend">${S.ds.map((s, k) => `<span><i class="dot" style="background:${SAN_COL[k % SAN_COL.length]}"></i>${esc(s.ten)} ${fUsd(s.v[n - 1], 1)}</span>`).join("")}${btc ? `<span><i class="dot" style="background:#e8743b"></i>BTC</span>` : ""}</div>`;
}
function lineSpark(vals, col, lo, hi) {
  const v = vals.filter((x) => !rN(x));
  if (v.length < 2) return "";
  lo = lo ?? Math.min(...v); hi = hi ?? Math.max(...v);
  const W = 600, H = 60, n = vals.length;
  const pts = vals.map((x, i) => rN(x) ? null : `${(i / (n - 1) * W).toFixed(1)},${(4 + (1 - (x - lo) / ((hi - lo) || 1)) * (H - 8)).toFixed(1)}`).filter(Boolean);
  return `<svg viewBox="0 0 ${W} ${H}" class="rdsvg" preserveAspectRatio="none" style="height:60px" aria-hidden="true"><polyline points="${pts.join(" ")}" fill="none" stroke="${col}" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`;
}

function viewTokens() {
  const rows = tkRows();
  return `<section class="card rdtk"><label class="sr-only" for="rdQ">Tìm token</label><input id="rdQ" class="inp" placeholder="Tìm token (BTC, Starknet…)" value="${esc(RD.q)}" autocomplete="off">
    <div class="row" style="gap:8px;margin-top:10px"><span class="sub" id="rdCnt">${rows.length} token</span>
      <label class="rdsel"><span class="sub">Xếp</span><select id="rdSort">${TK_XEP.map(([k, t]) => `<option value="${k}"${RD.sort === k ? " selected" : ""}>${t}</option>`).join("")}</select></label></div></section>
    <section class="card" id="rdList" style="padding:2px 14px">${tokenRows(rows)}</section>`;
}
function tkPhu(t) {                         // số phụ theo cách xếp đang chọn (để thấy vì sao token đứng ở vị trí đó)
  const m = t.mfi_dem || [];
  return {cex: `CEX ${rsc(t.diem.CEX)}`, mefi: `MEFI ${rsc(t.diem.MEFI)}`, mfi: `Tiền vào bất thường 7 ngày: ${m[1] ?? 0} lần`,
          gini: rN(t.gini) ? "" : `Gini ${t.gini.toFixed(3)}`,
          gini7: rN(t.gini_7d) ? "" : `Gini 7 ngày ${t.gini_7d > 0 ? "+" : ""}${t.gini_7d.toFixed(3)}`}[RD.sort] || "";
}
function tokenRows(rows) {
  if (!rows.length) return `<p class="empty">Không có token phù hợp</p>`;
  return rows.map((t) => { const phu = tkPhu(t);
    return `<button class="rdtr" data-rsym="${esc(t.sym)}">
    <div class="rdtra">${logo(t.img, t.sym)}<div class="rdtrn"><div><b>${esc(t.sym)}</b> ${capChip(t)}</div><div class="sub rdname">#${t.hang} · ${esc(t.ten)}</div></div>
      <div class="rdm"><div class="rdpx">${fPx(t.gia)}</div><div class="${rcls(t.c24)}" style="font-size:12px;font-weight:600">${fPct(t.c24)}</div></div></div>
    <div class="rdtrb"><span class="rdgem">GEM <b style="color:${scoreColor(t.diem.GEM)}">${rsc(t.diem.GEM)}</b></span>${phu ? `<span class="rdphu">${esc(phu)}</span>` : ""}</div>
  </button>`; }).join("");
}

// ---------- Ngành · Hệ (kiểu A1Radar Sector Momentum): xếp theo dòng tiền hoặc động lượng giá, bấm ra coin ----------
function chartWrap(svg) { return `<div class="rdchart">${svg}<div class="rdfloat" data-rfloat="1" hidden></div></div>`; }
function viewNganh(mode) {               // mode "gia": trang Sector Momentum (chỉ xem động lượng giá)
  const all = RADAR.nganh || [];
  if (!all.length) return `<section class="card"><p class="empty">Chưa có dữ liệu ngành – Smart Money tải 18 ngành và 16 hệ từ CoinGecko mỗi sáng, lượt sau sẽ có</p></section>`;
  // biểu đồ thanh ngang (09/12/2026, chủ duyệt): thanh dài = mạnh; 3 cách xem
  const m = mode || (["net", "tien", "gia"].includes(RD.nsort) ? RD.nsort : "net"), nh = RD.nhom === "he" ? "he" : "nganh";
  const nn = (x) => rN(x) ? null : +x;
  const sorter = {net: (a, b) => (nn(b.net1) ?? -Infinity) - (nn(a.net1) ?? -Infinity),
                  tien: (a, b) => (b.s7 || 0) - (a.s7 || 0) || (b.s1 || 0) - (a.s1 || 0) || (b.kl_x || 0) - (a.kl_x || 0),
                  gia: (a, b) => a.hang - b.hang}[m];
  const ns = all.filter((x) => (x.nhom || "nganh") === nh).slice().sort(sorter);
  const p0 = (x) => rN(x) ? "–" : (x > 0 ? "+" : "") + Math.round(x) + "%";
  const len = (x) => rN(x) || !x ? "" : x > 0 ? `<span class="ok"> ▲${x}</span>` : `<span class="bad"> ▼${-x}</span>`;
  const mx = Math.max(...ns.map((s) => Math.abs(m === "net" ? nn(s.net1) || 0 : m === "tien" ? s.s7 || 0 : s.diem || 0)), 1e-9);
  const usd = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + fUsd(Math.abs(v), 1);
  let h = `<section class="card" style="padding:10px 12px"><div class="row" style="gap:8px;flex-wrap:wrap">${seg("nhom", nh, [["nganh", "Nhóm ngành"], ["he", "Hệ sinh thái"]])}</div>
    ${mode ? "" : seg("nsort", m, [["net", "Mua ròng"], ["tien", "⚡ Bất thường"], ["gia", "Động lượng"]])}
    <div class="sub" style="margin:4px 0 6px">${{net: "Tiền mua chủ động trừ bán chủ động hôm qua (Binance spot), cộng các token Smart Money theo dõi trong nhóm. Xanh = tiền vào, đỏ = tiền ra.",
      tien: "Số lần tiền vào bất thường (MFI đột biến) 7 ngày của các token theo dõi trong nhóm.", gia: "Điểm động lượng giá 0–100 (giá 7 / 30 ngày, độ rộng, MFI)."}[m]}</div>`;
  ns.forEach((s, i) => {
    const open = RD.openId === s.id;
    let bar, val, sub;
    if (m === "net") {
      const v = nn(s.net1), w = v === null ? 0 : Math.sqrt(Math.abs(v) / mx) * 50;          // thang căn bậc hai: nhóm nhỏ vẫn thấy thanh
      bar = `<span class="rdbrc mid">${v === null ? "" : `<i class="${v >= 0 ? "in" : "out"}" style="${v >= 0 ? "left" : "right"}:50%;width:${Math.max(w, 1).toFixed(1)}%"></i>`}</span>`;
      val = `<b class="${rcls(v)}">${v === null ? "–" : usd(v)}</b>`;
      sub = `${s.so_td} token · 24h ${p0(s.c24)}`;
    } else if (m === "tien") {
      bar = `<span class="rdbrc"><i class="mfi" style="width:${Math.max((s.s7 || 0) / mx * 100, s.s7 ? 2 : 0).toFixed(1)}%"></i></span>`;
      val = `<b class="rdz">⚡${s.s7 || 0}</b>`;
      sub = `${s.so_td} token · ⚡1 ngày ${s.s1 || 0} · ⚡30 ngày ${s.s30 || 0}`;
    } else {
      bar = `<span class="rdbrc"><i style="width:${Math.max(s.diem || 0, 1).toFixed(1)}%;background:${scoreColor(s.diem)}"></i></span>`;
      val = `<b style="color:${scoreColor(s.diem)}">${rsc(s.diem)}</b>`;
      sub = `7 ngày ${p0(s.c7)} · rộng ${rN(s.rong7) ? "–" : Math.round(s.rong7) + "%"}${len(s.len_7d) ? ` · hạng${len(s.len_7d)}` : ""}`;
    }
    h += `<button class="rdbr" data-rsec="${esc(s.id)}" aria-expanded="${open}"><span class="rdbrn"><b>${i + 1}. ${esc(s.ten)}</b><span class="sub">${sub}</span></span>${bar}${val}</button>`;
    if (open) {
      const cs = s.coins || [];
      h += `<div class="rdsecx"><div class="grid2">
          <div class="tile"><div class="k">24 giờ · 7 ngày</div><div class="v"><span class="${rcls(s.c24)}">${fPct(s.c24, 1)}</span> · <span class="${rcls(s.c7)}">${fPct(s.c7, 1)}</span></div></div>
          <div class="tile"><div class="k">Mua ròng hôm qua (Binance)</div><div class="v ${rcls(s.net1)}">${rN(s.net1) ? "–" : (s.net1 >= 0 ? "+" : "−") + fUsd(Math.abs(s.net1))}</div></div>
          <div class="tile"><div class="k">KL hôm qua / TB 7 ngày</div><div class="v">${rN(s.kl_x) ? "–" : s.kl_x.toFixed(2) + "×"}</div></div>
          <div class="tile"><div class="k">Hơn / kém BTC 7 ngày</div><div class="v ${rcls(s.rs7)}">${rN(s.rs7) ? "–" : (s.rs7 > 0 ? "+" : "") + s.rs7.toFixed(1) + " điểm"}</div></div></div>
        <div class="rdcl rdclh" style="margin-top:8px"><span>Coin</span><span>Vốn hoá</span><span>24h</span><span>7D</span><span>⚡7D</span></div>
        ${cs.map((c) => { const tk = c.td && RADAR.tokens.find((x) => x.sym === c.td);
          const inner = `<span class="rdcn">${tk ? logo(tk.img, c.s, 22) : ""}<b>${esc(c.s)}</b></span><span>${fUsd(c.m, 1)}</span><span class="${rcls(c.c1)}">${p0(c.c1)}</span><span class="${rcls(c.c7)}">${p0(c.c7)}</span><span class="rdz">${tk ? "⚡" + ((tk.mfi_dem || [])[1] ?? 0) : "–"}</span>`;
          return tk ? `<button class="rdcl" data-rpop="${esc(c.td)}">${inner}</button>` : `<div class="rdcl mute">${inner}</div>`; }).join("")}
        <div class="sub" style="margin-top:6px">Coin đậm = Smart Money đang theo dõi, bấm để mở thẻ coin. Coin mờ chưa có trên Binance hoặc ngoài top 200.</div></div>`;
    }
  });
  h += info(m === "net" ? "Thanh dài = tiền lớn (thang co giãn để nhóm nhỏ vẫn thấy thanh; xem số bên phải). Chỉ tính token Smart Money theo dõi có trên Binance. Bấm một nhóm để xem coin và khối lượng."
    : m === "tien" ? "⚡ = số lần MFI đột biến (khối lượng / vốn hoá ≥ 2,5 lần trung vị 30 ngày) của các token theo dõi trong nhóm. Nhóm nhiều token thường có số lớn hơn. Bấm một nhóm để xem coin."
    : "Điểm 0–100 = trung bình thứ hạng trong nhóm của: % giá 7 / 30 ngày (trọng số vốn hoá), độ rộng (% top 30 tăng giá 7 ngày), tỷ lệ token có MFI đột biến 7 ngày. ▲▼ = số bậc leo / tụt so với 7 ngày trước. <b>Chưa backtest – chỉ tham khảo.</b>") + `</section>`;
  return h;
}

// ---------- các trang danh sách kiểu A1Radar (09/12/2026) ----------
// một dòng token: hạng · logo · mã + dòng phụ · số bên phải; bấm mở trang coin (tab chỉ định nếu có)
function rkRow(t, i, right, sub, tab) {
  const go = hasCT(t.sym), inner = `<span class="rk">${i + 1}</span>${logo(t.img, t.sym, 28)}<div class="rdrkn"><div><b>${esc(t.sym)}</b> <span class="sub">${fPx(t.gia)}</span></div>
    <div class="sub rdname">${sub}</div></div><div class="rdrkv">${right}</div>`;
  return go ? `<button class="rdrk" data-rsym="${esc(t.sym)}"${tab ? ` data-rtab="${tab}"` : ""}>${inner}</button>` : `<div class="rdrk">${inner}</div>`;
}
const rkList = (rows, f, empty) => rows.length ? rows.map((t, i) => f(t, i)).join("") : `<p class="empty">${empty || "Chưa có token đủ dữ liệu"}</p>`;
// chip vốn hoá kiểu A1Radar: LARGE ≥ 1 tỷ · MID ≥ 100 triệu · LOW ≥ 20 triệu · SUPER LOW dưới 20 triệu USD
const capChip = (t) => t.cap ? `<span class="rdcap ${String(t.cap).toLowerCase().replace(/ /g, "-")}">${esc(t.cap)}</span>` : "";
const CAP_OPT = [["all", "Tất cả"], ["LARGE", "LARGE"], ["MID", "MID"], ["LOW", "LOW"], ["SUPER LOW", "SUPER LOW"]];
const CAP_COL = {"LARGE": "#1f5eff", "MID": "#7c3aed", "LOW": "#e08a00", "SUPER LOW": "#dc2626"};   // màu chấm theo nhóm vốn hoá (giống nhãn rdcap)
const tkCell = (t) => `<span class="rdtk">${logo(t.img, t.sym, 20)}<b>${esc(t.sym)}</b></span>`;
// hàng nút lọc trượt ngang (kiểu thanh lọc A1Radar); opts: [giá trị, nhãn, số đếm?]
function pills(name, cur, opts) {
  return `<div class="rdscroll">${opts.map(([v, t, n]) => `<button data-rset="${name}" data-rval="${esc(v)}" class="${String(cur) === String(v) ? "on" : ""}" aria-pressed="${String(cur) === String(v)}">${esc(t)}${n === undefined ? "" : `<i>${n}</i>`}</button>`).join("")}</div>`;
}
// biểu đồ cột top 15 kiểu A1Radar: #1 trắng viền xanh, #2–3 xanh nhạt, còn lại xanh đậm; bấm cột -> dòng chi tiết bên dưới.
// rows đã xếp giảm dần; mỗi dòng cần sym (khoá chọn) và có thể có lab (nhãn), img; val âm vẽ cùng chiều theo độ lớn.
function topBars(rows, key, val, fmt, detail, note) {   // note(r): dòng số nhỏ dưới số chính (tuỳ chọn)
  if (!rows.length) return `<p class="empty">Chưa có dữ liệu</p>`;
  const sel = rows.find((r) => r.sym === RD[key]) || rows[0];
  const mx = Math.max(...rows.map((r) => Math.abs(val(r)) || 0), 1e-12);
  return `<div class="rdtb">${rows.map((r, i) => { const v = val(r) || 0;
    return `<button class="rdtbc${i === 0 ? " r1" : i < 3 ? " r2" : ""}${r === sel ? " on" : ""}${v < 0 ? " am" : ""}" data-rset="${key}" data-rval="${esc(r.sym)}" aria-pressed="${r === sel}">
      <span class="rdtbv">${esc(fmt(v))}</span>${note ? note(r) : ""}<span class="rdtbb"><i style="height:${Math.max(3, 100 * Math.abs(v) / mx).toFixed(1)}%"></i></span>
      ${r.img !== undefined ? logo(r.img, r.sym, 20) : ""}<span class="rdtbs">${esc(r.lab || r.sym)}</span></button>`; }).join("")}</div>
    <div class="rdtbd">${detail(sel)}</div>
    <div class="legend"><span><i class="dot" style="background:#fff;border:1px solid #1f5eff"></i>#1</span><span><i class="dot" style="background:#8fb6ff"></i>#2–3</span><span><i class="dot" style="background:#2f5fd0"></i>còn lại</span></div>`;
}
const nguonDong = (t, ngay) => `<p class="sub" style="margin:8px 0 0">Nguồn: ${t} · dữ liệu ngày ${esc(fDate(ngay || RADAR.ngay_nen || RADAR.ngay))}</p>`;
// số ví không phải coin nào cũng chụp được mỗi ngày: nói thẳng coin nào đang dùng số cũ / không đủ ví để chấm điểm
function viCanhBao() {
  const V = RADAR.tokens.filter((t) => t.vi), cu = V.filter((t) => t.vi.tre > 0), lo = V.filter((t) => !t.vi.tre && t.vi.nhip > 1), it = V.filter((t) => t.vi.it_vi), le = V.filter((t) => t.vi.lech);
  const ds = (xs) => esc(xs.map((t) => t.sym).join(", "));
  return (cu.length ? `<p class="sub bad" style="margin:8px 0 0">⚠️ ${cu.length} coin đang dùng số ví cũ (cũ nhất ${esc(fDate(cu.map((t) => t.vi.ngay_anh).sort()[0]))}) nên không có số 24H: ${ds(cu)}</p>` : "")
    + (lo.length ? `<p class="sub" style="margin:8px 0 0">${lo.length} coin lỡ ảnh chụp ngày trước, thay đổi mới nhất gộp nhiều ngày nên không có số 24H: ${ds(lo)}</p>` : "")
    + (it.length ? `<p class="sub" style="margin:8px 0 0">Không chấm điểm cá voi vì ví thường đọc được giữ dưới 10% nguồn cung: ${ds(it)}</p>` : "")
    + (le.length ? `<p class="sub" style="margin:8px 0 0">Không chấm điểm cá voi vì một, hai ví rất lớn quyết định con số 30 ngày: ${ds(le)}</p>` : "");
}
const viIt = (H) => `ví thường đọc được chỉ giữ ${rN(H.dem_pct) ? "ít" : H.dem_pct.toFixed(1).replace(".", ",") + "%"} nguồn cung, không đủ để chấm`;
const viLech = (H) => `${H.lech.n === 1 ? "một" : "hai"} ví rất lớn đổi ${H.lech.pct.toFixed(1).replace(".", ",")}% nguồn cung trong 30 ngày, lấn át các ví còn lại nên không chấm`;
const viKo = (H) => H && H.it_vi ? viIt(H) : H && H.lech ? viLech(H) : "";     // lý do không chấm điểm cá voi
const viNgan = (H) => H && H.it_vi ? "không đủ ví để chấm" : H && H.lech ? "một, hai ví quá lớn nên không chấm" : "";
function viLine(H) {                       // một dòng trên các trang ví của một coin
  if (!H || H.bo) return "";
  const x = [H.tre > 0 ? `⚠️ Số ví đang là ngày <b>${esc(fDate(H.ngay_anh))}</b>, chậm ${H.tre} ngày so với giá.` : "",
    H.nhip > 1 ? `Thay đổi mới nhất gộp ${H.nhip} ngày vì lỡ ảnh chụp.` : "", H.it_vi ? `Không chấm điểm cá voi: ${viIt(H)} (phần lớn nằm ở sàn, cầu nối, hợp đồng hoặc ví dự án).` : "",
    H.lech ? `Không chấm điểm cá voi: ${viLech(H)}. Chưa rõ ví đó của ai.` : ""].filter(Boolean);
  return x.length ? `<div class="banner">${x.join(" ")}</div>` : "";
}
// các ngày nằm trong n ngày lịch gần nhất của chuỗi [[ngày, …]]
const trongNgay = (ch, n) => { if (!ch.length) return []; const m = Date.parse(ch[ch.length - 1][0]) - n * 864e5; return ch.filter((r) => Date.parse(r[0]) > m); };
const gemN = (t) => GEM_K7.filter((k) => !rN(t.diem[k])).length;       // số điểm thành phần có số
const GEM_K7 = ["CEX", "HLD", "MEFI", "BAND", "CLUS", "UNLK", "ELITE"];
const chipC = (txt, cls) => `<span class="chip ${cls || ""}">${esc(txt)}</span>`;
function signed(v, f) { return rN(v) ? "–" : `<span class="${rcls(v)}">${v > 0 ? "+" : v < 0 ? "−" : ""}${f(Math.abs(v))}</span>`; }

// ---------- Exchange Volume Radar (màn A1Radar 09/12/2026): 4 loại sàn · biểu đồ theo sàn + giá BTC · bảng từng sàn ----------
const SAN_LOAI = [["spot", "Spot", "#3b6fe0"], ["fut", "Futures", "#d99a1e"], ["dex", "DEX", "#1f9d6b"], ["perp", "Perps", "#8b6ad8"]];
const SAN_TEN = Object.fromEntries(SAN_LOAI.map(([k, n]) => [k, n]));
const SAN_KHUNG = [["7", "7D"], ["30", "30D"], ["90", "90D"], ["180", "180D"]];
const SAN_MAU = ["#f0b90b", "#3b82f6", "#0d1b2a", "#7c4dcc", "#94a3b8"];
function sanRows(lo) {                       // các sàn của 1 loại (hoặc "all"): [{ten, loai, v[]}]
  const L = ((RADAR.tt || {}).san || {}).loai || {};
  return (lo === "all" ? SAN_LOAI.map(([k]) => k) : [lo]).flatMap((k) => (L[k] || []).map((r) => ({ten: r.ten, loai: k, v: r.v})));
}
const sumAt = (rows, i) => rows.reduce((a, r) => a + (r.v[i] || 0), 0);
// gộp theo tên sàn, giữ 4 sàn lớn nhất trong khung đang xem, còn lại vào "Khác"
function sanGop(rows, a, b) {
  const by = {};
  rows.forEach((r) => { const g = by[r.ten] || (by[r.ten] = {ten: r.ten, v: r.v.map(() => 0)}); r.v.forEach((x, i) => { g.v[i] += x || 0; }); });
  const gs = Object.values(by).sort((x, y) => y.v.slice(a, b).reduce((s, q) => s + q, 0) - x.v.slice(a, b).reduce((s, q) => s + q, 0));
  if (gs.length <= 5) return gs;
  const khac = {ten: "Khác", v: gs[0].v.map(() => 0)};
  gs.slice(4).forEach((g) => g.v.forEach((x, i) => { khac.v[i] += x; }));
  return [...gs.slice(0, 4), khac];
}
// cột xếp chồng theo sàn (hoặc đường từng sàn khi "So sánh") + đường giá BTC trục phải
function sanChart(rows, n, mode, chi) {
  const S = RADAR.tt.san, N0 = S.ngay.length, a = Math.max(0, N0 - n), ng = S.ngay.slice(a), m = ng.length;
  if (m < 2 || !rows.length) return `<p class="empty">Chưa có dữ liệu sàn</p>`;
  let gs = sanGop(rows, a, N0);
  if (chi && chi !== "all") gs = gs.filter((g) => g.ten === chi);
  const W = 600, H = 210, pl = 4, pr = 4, bw = (W - pl - pr) / m;
  const tot = ng.map((_, i) => gs.reduce((s, g) => s + (g.v[a + i] || 0), 0));
  const mx = mode === "cmp" ? Math.max(...gs.flatMap((g) => g.v.slice(a)), 1) : Math.max(...tot, 1);
  const col = (k, g) => g.ten === "Khác" ? SAN_MAU[4] : SAN_MAU[k % 4];
  let s = "";
  for (let q = 1; q <= 3; q++) s += `<line x1="0" x2="${W}" y1="${(H - q * (H - 16) / 3).toFixed(1)}" y2="${(H - q * (H - 16) / 3).toFixed(1)}" stroke="var(--line)" stroke-dasharray="2 4"/>`;
  if (mode === "cmp") {
    gs.forEach((g, k) => { s += `<polyline points="${ng.map((_, i) => `${(pl + i * bw + bw / 2).toFixed(1)},${(H - (g.v[a + i] || 0) / mx * (H - 16)).toFixed(1)}`).join(" ")}" fill="none" stroke="${col(k, g)}" stroke-width="2"/>`; });
  } else {
    ng.forEach((_, i) => { let y = H;
      gs.forEach((g, k) => { const hh = (g.v[a + i] || 0) / mx * (H - 16); y -= hh;
        if (hh > 0.2) s += `<rect x="${(pl + i * bw + bw * 0.12).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(bw * 0.76, 0.8).toFixed(1)}" height="${hh.toFixed(1)}" fill="${col(k, g)}"/>`; }); });
  }
  const bt = S.btc.slice(a), bv = bt.filter((x) => x);
  if (bv.length > 2) {
    const lo = Math.min(...bv), hi = Math.max(...bv);
    s += `<polyline points="${bt.map((x, i) => x ? `${(pl + i * bw + bw / 2).toFixed(1)},${(8 + (1 - (x - lo) / ((hi - lo) || 1)) * (H - 40)).toFixed(1)}` : null).filter(Boolean).join(" ")}" fill="none" stroke="#e8743b" stroke-width="2.2"/>`;
  }
  ng.forEach((d, i) => { const ds = gs.map((g) => `${g.ten} ${fUsd(g.v[a + i], 2)}`).join(" · ");
    s += `<rect x="${(pl + i * bw).toFixed(1)}" y="0" width="${bw.toFixed(2)}" height="${H}" fill="transparent" data-tip="${esc(d)} · Tổng ${esc(fUsd(tot[i], 2))} · ${esc(ds)}${bt[i] ? esc(" · BTC " + fPx(bt[i])) : ""}"/>`; });
  return chartWrap(`<svg viewBox="0 0 ${W} ${H + 16}" class="rdsvg" role="img" aria-label="Khối lượng theo sàn">${s}<line class="rdx" x1="0" x2="0" y1="0" y2="${H}" stroke="#0d1b2a" stroke-dasharray="3 3" visibility="hidden"/>
    <text x="2" y="12" class="rdax">${esc(fUsd(mx, 1))}</text><text x="2" y="${H + 13}" class="rdax">${esc(ng[0].slice(5))}</text><text x="${W - 2}" y="${H + 13}" class="rdax" text-anchor="end">${esc(ng[m - 1].slice(5))}</text></svg>`)
    + `<div class="legend">${gs.map((g, k) => `<span><i class="dot" style="background:${col(k, g)}"></i>${esc(g.ten)}</span>`).join("")}${bv.length > 2 ? `<span><i class="dot" style="background:#e8743b"></i>BTC</span>` : ""}</div>`;
}
function sanSpark(lo, n, color) {
  const S = RADAR.tt.san, rows = sanRows(lo), a = Math.max(0, S.ngay.length - n);
  return lineSpark(S.ngay.slice(a).map((_, i) => sumAt(rows, a + i) || null), color);
}
const pctChip = (v, suf) => rN(v) ? "" : `<span class="${rcls(v)}" style="font-weight:700;font-size:12px">${v > 0 ? "+" : ""}${v.toFixed(1)}%${suf ? `<span class="sub" style="font-weight:500"> ${suf}</span>` : ""}</span>`;
function viewSanVol() {
  const T = RADAR.tt, K = T.kl || {}, S = T.san || {};
  if (!S.ngay || !S.ngay.length) return `<section class="card"><div class="label">Exchange Volume Radar</div><p class="empty">Chưa có dữ liệu sàn – có sau lượt chạy kế tiếp</p></section>`;
  const lo = ["spot", "fut", "dex", "perp", "all"].includes(RD.svL) ? RD.svL : "spot", n = +RD.svN || 90, mode = RD.svM === "cmp" ? "cmp" : "stack";
  const rows = sanRows(lo), N0 = S.ngay.length, a = Math.max(0, N0 - n);
  const nhom = sanGop(rows, a, N0).map((g) => g.ten), chi = nhom.includes(RD.svX) ? RD.svX : "all";
  const tong = K.tong || 0;
  let h = `<section class="card"><div class="row"><div class="label" style="margin:0">Exchange Volume Radar</div>${seg("svM", mode, [["stack", "Xếp chồng"], ["cmp", "So sánh"]])}</div>
    <div class="sub">So sánh khối lượng giao dịch giữa các sàn theo ngày, cùng diễn biến giá BTC</div>
    <div class="sub">Cập nhật hằng ngày · ${fDate(S.ngay[N0 - 1])}</div>
    <div class="row" style="margin-top:10px;align-items:baseline;justify-content:flex-start;gap:10px;flex-wrap:wrap"><b>Tổng quan 24h</b><span class="big" style="font-size:24px">${fUsd(K.tong)}</span>${pctChip(K.tong_1d_pct, "24H")} ${pctChip(K.vs_7d_pct, "7D")} ${pctChip(K.vs_30d_pct, "30D")}</div>
    <div class="grid2" style="margin-top:10px">${SAN_LOAI.map(([k, ten, c]) => { const v = K[k];
      return `<button class="tile rdsv${lo === k ? " on" : ""}" style="--c:${c}" data-rset="svL" data-rval="${k}" aria-pressed="${lo === k}"><div class="row"><span class="k">${ten}</span><span class="rdsvp">${tong && v ? Math.round(100 * v / tong) : 0}%</span></div>
        <div class="v">${fUsd(v)}</div><div>${k === "dex" && (S.dex_uoc || []).length ? `<span class="sub">DefiLlama chưa chốt ngày ${fDate(S.ngay[N0 - 1]).slice(0, 5)} · tạm số ngày trước</span>` : pctChip((K.c24 || {})[k], "24H")}</div><div class="k">${tong && v ? (100 * v / tong).toFixed(1) : "0"}% tổng khối lượng giao dịch</div>${((S.thieu || {})[k] || []).length ? `<div class="sub bad">⚠️ Chưa lấy được ${esc(S.thieu[k].join(", "))}, tổng chưa gồm sàn này</div>` : ""}${sanSpark(k, n, c)}</button>`; }).join("")}</div></section>
  <section class="card">${pills("svL", lo, [...SAN_LOAI.map(([k, ten]) => [k, ten, sanRows(k).length]), ["all", "Tất cả", sanRows("all").length]])}
    ${seg("svN", String(n), SAN_KHUNG)}
    ${pills("svX", chi, [["all", "Tất cả"], ...nhom.map((x) => [x, x])])}
    ${sanChart(rows, n, mode, chi)}</section>`;
  const L = rows.map((r) => { const v = r.v, m = v.length, t7 = v.slice(-7), p7 = v.slice(-14, -7);
    const tb7 = t7.reduce((s, x) => s + (x || 0), 0) / (t7.length || 1), tbp = p7.length === 7 ? p7.reduce((s, x) => s + (x || 0), 0) / 7 : null;
    return {ten: r.ten, loai: r.loai, d24: v[m - 1] || 0, tb7, c7: tbp ? 100 * (tb7 / tbp - 1) : null}; }).sort((x, y) => y.d24 - x.d24);
  const tg = L.reduce((s, r) => s + r.d24, 0) || 1;
  h += `<section class="card"><div class="row"><div class="label" style="margin:0">Chi tiết theo sàn · ${esc(lo === "all" ? "Tất cả" : SAN_TEN[lo])}</div><span class="sub">${L.length} sàn</span></div>
    <div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Sàn</th><th>Loại</th><th>Khối lượng 24 giờ</th><th>Thị phần</th><th>KL trung bình 7 ngày</th><th>Thay đổi 7D</th></tr>
    ${L.map((r, i) => `<tr><td>${i + 1}</td><td><b>${esc(r.ten)}</b></td><td><span class="rdcap">${esc(SAN_TEN[r.loai].toUpperCase())}</span></td><td><b>${fUsd(r.d24)}</b></td>
      <td><span class="rdpct"><span class="rdbar"><i style="width:${(100 * r.d24 / tg).toFixed(1)}%;background:#5b8def"></i></span>${(100 * r.d24 / tg).toFixed(1)}%</span></td><td>${fUsd(r.tb7)}</td><td>${pctChip(r.c7)}</td></tr>`).join("")}</table></div>
    ${info("Khối lượng 24 giờ = khối lượng trọn ngày gần nhất đã chốt (00:00–24:00 UTC). CoinGecko ghi khối lượng ngày D vào mốc 00:00 ngày D+1 nên QBK gán lại về đúng ngày D; sàn tập trung và perp quy USD theo giá BTC ngày đó; DEX lấy thẳng USD từ DefiLlama (ngày cuối DefiLlama chưa chốt thì tạm lấy ngày trước và không tính % 24H). Thị phần = phần của sàn trong nhóm đang xem. Thay đổi 7D = KL trung bình 7 ngày gần nhất so với 7 ngày trước đó. Perps = 8 sàn perp phi tập trung lớn nhất hôm nay; Futures chỉ gồm sàn tập trung.")}
    ${nguonDong("CoinGecko (exchanges, derivatives), DefiLlama (DEX)")}</section>`;
  return h;
}
// thẻ nhỏ Exchange Volume Radar ở Bảng điều khiển
function sanMini() {
  const S = RADAR.tt.san, K = RADAR.tt.kl || {};
  if (!S || !S.ngay || !S.ngay.length) return "";
  const lo = ["spot", "fut", "perp"].includes(RD.dmL) ? RD.dmL : "spot", n = +RD.dmN || 30;
  return `<section class="card"><div class="row"><div><div class="sub">Exchange Volume Radar · ${SAN_TEN[lo]}</div><div class="row" style="justify-content:flex-start;gap:8px"><b class="big" style="font-size:22px">${fUsd(K[lo])}</b>${pctChip((K.c24 || {})[lo])}</div></div>
      <button class="btn ghost" data-rview="sanvol" style="padding:6px 10px">Mở radar →</button></div>
    ${seg("dmL", lo, [["spot", "Spot"], ["fut", "Futures"], ["perp", "Perps"]])}${seg("dmN", String(n), [["7", "7D"], ["30", "30D"], ["90", "90D"]])}
    ${sanChart(sanRows(lo), n, "stack", "all")}</section>`;
}

// ---------- Trading Volume Overview (màn A1Radar): treemap mua ròng / bán ròng từng token, USDT ----------
function squarify(items, x, y, w, h) {      // items: [{a: diện tích tương đối}] đã xếp giảm dần
  const out = [], tot = items.reduce((s, it) => s + it.a, 0);
  if (!tot) return out;
  let rest = items.map((it) => ({it, a: it.a * w * h / tot}));
  const worst = (row, s) => { const sm = row.reduce((t, r) => t + r.a, 0), mx = Math.max(...row.map((r) => r.a)), mn = Math.min(...row.map((r) => r.a));
    return Math.max(s * s * mx / (sm * sm), sm * sm / (s * s * mn)); };
  while (rest.length) {
    const sh = Math.min(w, h);
    let row = [rest[0]], best = worst(row, sh), i = 1;
    while (i < rest.length) { const r2 = row.concat(rest[i]), w2 = worst(r2, sh); if (w2 > best) break; row = r2; best = w2; i++; }
    const sm = row.reduce((t, r) => t + r.a, 0), th = sm / sh;
    let off = 0;
    row.forEach((r) => { const len = r.a / th;
      out.push(w >= h ? {it: r.it, x, y: y + off, w: th, h: len} : {it: r.it, x: x + off, y, w: len, h: th}); off += len; });
    if (w >= h) { x += th; w -= th; } else { y += th; h -= th; }
    rest = rest.slice(row.length);
  }
  return out;
}
// Mua ròng trực tiếp cho top 500 CoinGecko (10/12/2026, chủ: trang chỉ có ~85 token theo dõi nên ít coin).
// Cùng công thức máy chủ: mỗi nến ngày Binance spot ĐÃ ĐÓNG (00:00 UTC) ròng = 2 × taker buy quote − quote volume (USDT);
// 1D = nến đóng gần nhất, 7D / 30D = tổng 7 / 30 nến. Bỏ stablecoin, coin bọc, vàng như danh sách theo dõi.
let KLV = null, KLV_LOAD = null;
const KLV_GAP = 10 * 60e3;
function klvLoad() {
  if (KLV_LOAD || (KLV && Date.now() - KLV.luc < KLV_GAP)) return;
  const D = bubData();
  if (!D) return;                               // chờ danh sách CoinGecko (Bubbles tải xong tự vẽ lại)
  const B = "https://data-api.binance.vision/api/v3/";
  KLV_LOAD = (async () => {
    const pairs = BUB_PAIRS || new Set((await fetch(B + "ticker/price").then((r) => r.ok ? r.json() : [])).map((x) => x.symbol));
    if (!pairs.size) throw new Error("không lấy được danh sách cặp Binance");
    BUB_PAIRS = pairs;
    const seen = new Set(), ds = [];
    const add = (r) => { if (seen.has(r.sym) || !/^[A-Z0-9]+$/.test(r.sym) || !pairs.has(r.sym + "USDT")) return; seen.add(r.sym); ds.push(r); };
    RADAR.tokens.forEach((t) => add({sym: t.sym, id: t.id, ten: t.ten, img: t.img, hang: t.hang}));   // token theo dõi luôn có
    let more = [];                               // CoinGecko hạng 251–500 (thiếu thì chỉ dùng top 250)
    try {
      const cs = await fetch("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=2&price_change_percentage=1h,24h,7d,30d,1y")
        .then((r) => r.ok ? r.json() : []);
      more = (Array.isArray(cs) ? cs : []).filter((c) => c && c.symbol).map((c) => ({sym: c.symbol.toUpperCase(), id: c.id, ten: c.name, img: c.image, hang: c.market_cap_rank,
        gia: c.current_price, mcap: c.market_cap, vol: c.total_volume, bo: cgBo(c), p: {"1h": c.price_change_percentage_1h_in_currency,
        "1d": c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h, "1w": c.price_change_percentage_7d_in_currency,
        "1m": c.price_change_percentage_30d_in_currency, "1y": c.price_change_percentage_1y_in_currency}}));
    } catch (_) { /* giữ top 250 */ }
    [...(D.live ? D.rows : []), ...more].filter((r) => !r.bo).sort((a, b) => (a.hang || 9e9) - (b.hang || 9e9)).forEach(add);
    const out = [], now = Date.now();
    let i = 0, loi = 0, ngay = "";
    KLV = {...(KLV || {}), dang: [0, ds.length]};
    const work = async () => {
      while (i < ds.length) {
        const r = ds[i++];
        try {
          const ks = await fetch(`${B}klines?symbol=${r.sym}USDT&interval=1d&limit=32`).then((x) => { if (!x.ok) throw new Error(x.status); return x.json(); });
          const k = ks.filter((x) => +x[6] < now), net = k.map((x) => 2 * +x[10] - +x[7]), n = net.length;
          const sum = (m) => n >= m ? net.slice(-m).reduce((a, b) => a + b, 0) : null;
          if (n) { const d = new Date(+k[n - 1][0]).toISOString().slice(0, 10); out.push({...r, d, net1: net[n - 1], net7: sum(7), net30: sum(30)}); if (d > ngay) ngay = d; }
        } catch (_) { loi++; }
        KLV.dang = [out.length + loi, ds.length];
        if ((out.length + loi) % 40 === 0) rdRender();
      }
    };
    await Promise.all(Array.from({length: 8}, work));
    const hom = out.filter((r) => r.d === ngay);  // bỏ cặp đã ngừng giao dịch (nến cuối cũ hơn ngày chung)
    if (!hom.length) throw new Error("Binance không trả nến");
    KLV = {rows: hom, luc: Date.now(), ngay, loi, cu: out.length - hom.length};
  })().catch((e) => { KLV = {...(KLV || {}), err: e.message || String(e), luc: Date.now(), dang: null}; })
    .finally(() => { KLV_LOAD = null; rdRender(); });
}
function viewKL() {
  const k = ["net1", "net7", "net30"].includes(RD.tvK) ? RD.tvK : "net1", ten = {net1: "1D", net7: "7D", net30: "30D"}[k];
  klvLoad();
  const live = !!(KLV && KLV.rows), src = live ? KLV.rows : RADAR.tokens;
  const ok = src.filter((t) => !rN(t[k]) && t[k] !== 0).sort((a, b) => Math.abs(b[k]) - Math.abs(a[k]));
  const mua = ok.filter((t) => t[k] > 0), ban = ok.filter((t) => t[k] < 0);
  const tm = mua.reduce((s, t) => s + t[k], 0), tb = -ban.reduce((s, t) => s + t[k], 0), mx = Math.abs((ok[0] || {})[k] || 1);
  const W = 100, H = 140, cells = squarify(ok.map((t) => ({t, a: Math.abs(t[k])})), 0, 0, W, H);
  const fm = (v) => (v > 0 ? "+" : "−") + fUsd(Math.abs(v), 1).replace("$", "");
  const tiles = cells.map(({it, x, y, w, h}) => { const t = it.t, v = t[k], s = Math.min(w, h * W / H), al = 0.45 + 0.55 * Math.sqrt(Math.abs(v) / mx);
    const big = s > 16, mid = s > 9, sm = !mid && s > 5;
    return `<button class="rdtm ${v > 0 ? "in" : "out"}" style="left:${x.toFixed(3)}%;top:${(100 * y / H).toFixed(3)}%;width:${w.toFixed(3)}%;height:${(100 * h / H).toFixed(3)}%;--al:${al.toFixed(2)}"
      data-rpop="${esc(t.sym)}" title="${esc(t.sym)} ${esc(fm(v))} USDT">${big ? logo(t.img, t.sym, 26) : ""}${mid ? `<b style="font-size:${big ? 15 : 11}px">${esc(t.sym)}</b><span>${esc(fm(v))}</span>` : sm ? `<b style="font-size:8px">${esc(t.sym)}</b>` : ""}</button>`; }).join("");
  const li = (xs) => xs.length ? xs.map((t, i) => `<div class="rdmv" data-rpop="${esc(t.sym)}" role="button" tabindex="0"><span class="rk">${i + 1}</span>${logo(t.img, t.sym, 22)}<div class="rdmvn"><b>${esc(t.sym)}</b><span class="sub">${t.hang ? "#" + t.hang : ""}</span></div><b class="${rcls(t[k])}" style="margin-left:auto">${esc(fm(t[k]))}</b></div>`).join("") : `<p class="empty">–</p>`;
  const dang = KLV_LOAD && KLV && KLV.dang ? `<div class="row" style="justify-content:flex-start;gap:8px;margin-top:8px"><div class="spin"></div><span class="sub">Đang lấy nến Binance cho top 500 coin… ${KLV.dang[0]}/${KLV.dang[1]}</span></div>` : "";
  const nguon = live ? `Binance spot (taker buy / quote volume), lấy trực tiếp lúc ${hhmm(KLV.luc)} · nến ngày đóng gần nhất ${esc(fDate(KLV.ngay))} · ${ok.length} token (top 500 CoinGecko có cặp USDT Binance + token theo dõi, bỏ stablecoin / coin bọc)${KLV.loi ? ` · ${KLV.loi} token lỗi khi lấy` : ""}${KLV.err ? ` · lần lấy lại gần nhất lỗi: ${esc(KLV.err)}` : ""}`
    : `Binance spot (taker buy / quote volume) · ${RADAR.tokens.length} token Smart Money theo dõi · dữ liệu ngày ${esc(fDate(RADAR.ngay_nen || RADAR.ngay))}${KLV && KLV.err ? ` · chưa lấy thêm được top 500 (${esc(KLV.err)})` : ""}`;
  return `<section class="card"><div class="row"><div class="label" style="margin:0">Trading Volume Overview</div>${seg("tvK", k, [["net1", "1D"], ["net7", "7D"], ["net30", "30D"]])}</div>
    <div class="sub">So sánh khối lượng mua ròng và bán ròng của từng token trên sàn CEX lớn, tính bằng USDT</div>${dang}
    <div class="grid3" style="margin-top:10px"><div class="tile"><div class="k">RÒNG</div><div class="v">${signed(tm - tb, (x) => fUsd(x, 2).replace("$", ""))} <span class="sub">USDT</span></div></div>
      <div class="tile"><div class="k">MUA / BÁN</div><div class="v" style="font-size:14px">${fUsd(tm, 2).replace("$", "")} / ${fUsd(tb, 2).replace("$", "")}</div><div class="rdmb"><i style="width:${(100 * tm / ((tm + tb) || 1)).toFixed(1)}%"></i></div></div>
      <div class="tile"><div class="k">TOKEN</div><div class="v">${ok.length}</div><div class="k"><span class="ok">${mua.length} mua</span> · <span class="bad">${ban.length} bán</span></div></div></div>
    ${ok.length ? `<div class="rdtmap">${tiles}</div>` : `<p class="empty">Chưa có số mua / bán ${ten}</p>`}
    ${info(`Mỗi ô là một token, diện tích theo độ lớn khối lượng ròng ${ten}: xanh = mua ròng, đỏ = bán ròng. Khối lượng ròng = mua chủ động − bán chủ động (lệnh khớp ngay, USDT) trên Binance spot, nến ngày 00:00 UTC. Ô nhỏ không đủ chỗ ghi tên: xem danh sách bên dưới. Bấm ô hoặc dòng để xem token.`)}
    <p class="sub" style="margin:8px 0 0">Nguồn: ${nguon}</p></section>
  ${ok.length ? `<section class="card"><div class="label">Tất cả token · ${ten}</div><div class="rd2t"><div><div class="khoi ok">▲ Mua ròng (${mua.length})</div>${li(mua)}</div><div><div class="khoi bad">▼ Bán ròng (${ban.length})</div>${li(ban)}</div></div></section>` : ""}`;
}

// ---------- Market Bubbles (màn A1Radar): bong bóng · dạng cột · top movers, 15M → 1Y, lấy trực tiếp ----------
let BUB = null, BUB_LOAD = null, BUB_PAIRS = null;   // BUB_PAIRS: cặp Binance spot đang giao dịch
// stablecoin / coin bọc / vàng: giống bộ lọc danh sách theo dõi ở máy chủ (qbk/a1radar/chay.py _stable_wrapped, GOLD);
// thêm cổ phiếu / quỹ token hoá (xStock, bStocks, Ondo Tokenized…) – không phải coin, máy chủ cũng không theo dõi
const CG_STABLE = new Set(["usdt", "usdc", "dai", "fdusd", "usde", "usds", "tusd", "pyusd", "usd1", "rlusd", "bfusd", "usdd", "frax",
  "usdp", "gusd", "lusd", "susde", "usdtb", "usd0", "eurc", "eurt", "usdx", "buidl", "usyc", "ustb", "usdg",
  "usdf", "usdai", "syrupusdc", "gho", "crvusd", "usdy", "ousg", "bsc-usd", "usdb", "dola", "susds", "fxusd", "xaut", "paxg"]);
const CG_WRAP = /^(w|st|wst|we|cb|r|m|s|bn|wb|j|lb|ez|rs|os|lst|ss)?(btc|eth|sol|bnb|steth|eeth|avax|beth|hype)$/;
function cgBo(c) {
  const s = String(c.symbol || "").toLowerCase(), p = c.current_price, c30 = Math.abs(c.price_change_percentage_30d_in_currency || 0);
  const stable = CG_STABLE.has(s) || (typeof p === "number" && p > 0.97 && p < 1.03 && c30 < 3) || ((s.includes("usd") || s.includes("eur")) && c30 < 3);
  const co_phieu = /tokeni[sz]ed|xstock|bstock/i.test(String(c.name || ""));
  return stable || co_phieu || (CG_WRAP.test(s) && !["eth", "btc", "sol", "bnb", "avax", "hype"].includes(s));
}
const BUB_KHUNG = [["15m", "15M"], ["1h", "1H"], ["1d", "1D"], ["1w", "1W"], ["1m", "1M"], ["1y", "1Y"]];
const BUB_RANK = [["100", "Top 100"], ["200", "Top 200"], ["250", "Top 250"]];
function bubLoad() {
  if (BUB_LOAD) return;
  const B = "https://data-api.binance.vision/api/v3/";
  BUB_LOAD = fetch("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1&price_change_percentage=1h,24h,7d,30d,1y")
    .then((r) => { if (!r.ok) throw new Error("CoinGecko trả lỗi " + r.status); return r.json(); })
    .then(async (cs) => {
      const rows = cs.filter((c) => c && c.symbol).map((c) => ({sym: c.symbol.toUpperCase(), id: c.id, ten: c.name, img: c.image, hang: c.market_cap_rank, gia: c.current_price,
        mcap: c.market_cap, vol: c.total_volume, bo: cgBo(c),
        p: {"1h": c.price_change_percentage_1h_in_currency, "1d": c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h,
            "1w": c.price_change_percentage_7d_in_currency, "1m": c.price_change_percentage_30d_in_currency, "1y": c.price_change_percentage_1y_in_currency}}));
      try {                                   // 15 phút: Binance (chỉ coin có cặp USDT)
        const all = await fetch(B + "ticker/price").then((r) => r.ok ? r.json() : []), ok = new Set(all.map((x) => x.symbol));
        if (ok.size) BUB_PAIRS = ok;
        const syms = [...new Set(rows.map((r) => r.sym + "USDT"))].filter((s) => ok.has(s) && /^[A-Z0-9]+$/.test(s)), m15 = {};
        for (let i = 0; i < syms.length; i += 100) {
          const tk = await fetch(B + "ticker?windowSize=15m&symbols=" + encodeURIComponent(JSON.stringify(syms.slice(i, i + 100)))).then((r) => r.ok ? r.json() : []);
          tk.forEach((x) => { m15[x.symbol] = +x.priceChangePercent; });
        }
        rows.forEach((r) => { r.p["15m"] = m15[r.sym + "USDT"]; });
      } catch (_) { /* thiếu 15M thì để trống */ }
      BUB = {rows, luc: Date.now()};
    })
    .catch((e) => { BUB = {err: e.message || String(e), luc: Date.now()}; })
    .finally(() => { BUB_LOAD = null; rdRender(); });
}
function bubData() {                         // dữ liệu bubbles: trực tiếp; lỗi thì tạm dùng token Smart Money (1D/1W/1M)
  if (!BUB || (Date.now() - BUB.luc > 3 * 60e3 && !BUB_LOAD)) bubLoad();
  if (BUB && BUB.rows) return {rows: BUB.rows, live: true};
  if (BUB && BUB.err) return {rows: RADAR.tokens.map((t) => ({sym: t.sym, ten: t.ten, img: t.img, hang: t.hang, gia: t.gia, p: {"1d": t.c24, "1w": t.c7, "1m": t.c30}})), live: false, err: BUB.err};
  return null;
}
function viewBub() {
  const D = bubData(), tab = ["bong", "cot", "mov"].includes(RD.bbT) ? RD.bbT : "bong", kh = BUB_KHUNG.some(([v]) => v === RD.bbK) ? RD.bbK : "1d";
  const rk = +RD.bbR || 100, q = (RD.bbQ || "").trim().toUpperCase();
  let h = `<section class="card"><div class="row"><div class="label" style="margin:0">Market Bubbles</div><span class="sub">${D && D.live ? "● Radar hoạt động" : ""}</span></div>
    ${seg("bbT", tab, [["bong", "Bong bóng"], ["cot", "Dạng cột"], ["mov", "Top Movers"]])}
    ${seg("bbK", kh, BUB_KHUNG)}${seg("bbR", String(rk), BUB_RANK)}
    <input id="rdBbQ" data-rq="bbQ" class="inp" type="search" placeholder="Tìm token" value="${esc(RD.bbQ || "")}" autocomplete="off">`;
  if (!D) return h + `<div class="row" style="justify-content:flex-start;gap:10px;margin:10px 0"><div class="spin"></div><b>Đang lấy giá trực tiếp…</b></div></section>`;
  const rows = D.rows.filter((r) => (r.hang || 9999) <= rk && !rN(r.p[kh]) && (!q || r.sym.includes(q)));
  if (D.err) h += `<p class="sub">Không lấy được giá trực tiếp (${esc(D.err)}) – đang hiện token Smart Money theo dõi, chỉ có 1D / 1W / 1M.</p>`;
  if (!rows.length) return h + `<p class="empty">${kh === "15m" ? "Chưa có số 15 phút (chỉ coin có cặp USDT trên Binance)" : "Không có token phù hợp"}</p></section>`;
  const byAbs = rows.slice().sort((a, b) => Math.abs(b.p[kh]) - Math.abs(a.p[kh]));
  if (tab === "bong") {
    const W = 360, Hh = 460, xs = byAbs.slice(0, 120), mx = Math.max(...xs.map((r) => Math.abs(r.p[kh])), 0.01);
    const tongS = xs.reduce((s, r) => s + (0.25 + Math.abs(r.p[kh]) / mx), 0), k = Math.sqrt(W * Hh * 0.55 / Math.PI / tongS);
    const rs = xs.map((r) => Math.max(7, k * Math.sqrt(0.25 + Math.abs(r.p[kh]) / mx))), pos = pack(rs, W, Hh);
    const cir = xs.map((r, i) => { const p = pos[i], up = r.p[kh] >= 0, c = up ? "#16a34a" : "#dc2626", ro = p.r;
      return `<g data-rpop="${esc(r.sym)}" style="cursor:pointer"><title>${esc(r.ten)} (${esc(r.sym)}) ${fPct(r.p[kh], 2)} · ${esc(fPx(r.gia))}</title>
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${ro.toFixed(1)}" fill="${c}" fill-opacity=".12" stroke="${c}" stroke-width="${ro > 25 ? 2.2 : 1.4}"/>
        ${ro >= 18 && r.img ? `<image href="${esc(r.img)}" x="${(p.x - ro * 0.32).toFixed(1)}" y="${(p.y - ro * 0.72).toFixed(1)}" width="${(ro * 0.64).toFixed(1)}" height="${(ro * 0.64).toFixed(1)}"/>` : ""}
        ${ro >= 11 ? `<text x="${p.x.toFixed(1)}" y="${(p.y + (ro >= 18 ? ro * 0.22 : 2)).toFixed(1)}" text-anchor="middle" class="rdbbs" style="font-size:${Math.max(7, ro * 0.3).toFixed(1)}px">${esc(r.sym)}</text>` : ""}
        ${ro >= 14 ? `<text x="${p.x.toFixed(1)}" y="${(p.y + (ro >= 18 ? ro * 0.52 : ro * 0.55)).toFixed(1)}" text-anchor="middle" class="rdbbp ${up ? "ok" : "bad"}" style="font-size:${Math.max(6.5, ro * 0.24).toFixed(1)}px">${fPct(r.p[kh], 1)}</text>` : ""}</g>`; }).join("");
    h += `<svg viewBox="0 0 ${W} ${Hh}" class="rdsvg rdbub" role="img" aria-label="Bong bóng thị trường">${cir}</svg>
      <div class="legend"><span><i class="dot" style="background:#16a34a"></i>Tăng</span><span><i class="dot" style="background:#dc2626"></i>Giảm</span><span>Kích thước theo độ lớn % thay đổi · ${xs.length} token</span></div>`;
  } else if (tab === "cot") {
    const xs = rows.slice().sort((a, b) => b.p[kh] - a.p[kh]), mx = Math.max(...xs.map((r) => Math.abs(r.p[kh])), 0.01);
    h += `<div class="rdcols">${xs.map((r) => `<div class="rdcolr" data-rpop="${esc(r.sym)}" role="button" tabindex="0">${logo(r.img, r.sym, 18)}<b>${esc(r.sym)}</b>
      <span class="rdbrc mid"><i class="${r.p[kh] >= 0 ? "in" : "out"}" style="${r.p[kh] >= 0 ? "left" : "right"}:50%;width:${Math.max(0.6, 50 * Math.abs(r.p[kh]) / mx).toFixed(1)}%"></i></span><span class="${rcls(r.p[kh])}">${fPct(r.p[kh], 2)}</span></div>`).join("")}</div>`;
  } else {
    const up = rows.filter((r) => r.p[kh] > 0).sort((a, b) => b.p[kh] - a.p[kh]).slice(0, 15), dn = rows.filter((r) => r.p[kh] < 0).sort((a, b) => a.p[kh] - b.p[kh]).slice(0, 15);
    const li = (xs) => xs.length ? xs.map((r, i) => `<div class="rdmv" ${hasCT(r.sym) ? `data-rsym="${esc(r.sym)}"` : `data-rpop="${esc(r.sym)}"`} role="button" tabindex="0"><span class="rk">${i + 1}</span>${logo(r.img, r.sym, 24)}<div class="rdmvn"><b>${esc(r.sym)}</b><span class="sub">#${r.hang || "–"} · ${fPx(r.gia)}</span></div><b class="${rcls(r.p[kh])}" style="margin-left:auto">${fPct(r.p[kh], 2)}</b></div>`).join("") : `<p class="empty">–</p>`;
    h += `<div class="grid2"><div><div class="khoi ok">▲ Tăng mạnh nhất</div>${li(up)}</div><div><div class="khoi bad">▼ Giảm mạnh nhất</div>${li(dn)}</div></div>`;
  }
  return h + info(`% thay đổi giá theo khung đã chọn (CoinGecko; riêng 15M lấy từ Binance spot, chỉ coin có cặp USDT). Lấy trực tiếp, tự làm mới sau 3 phút khi mở lại trang.`)
    + `<p class="sub" style="margin:8px 0 0">Nguồn: CoinGecko markets${kh === "15m" ? ", Binance" : ""}${D.live && BUB.luc ? ` · lấy lúc ${new Date(BUB.luc).toLocaleTimeString("vi-VN", {hour: "2-digit", minute: "2-digit"})}` : ""}</p></section>`;
}
// Top movers 1h ở Bảng điều khiển (lấy trực tiếp cùng nguồn Bubbles)
function moversMini() {
  const D = bubData();
  if (!D || !D.live) return "";
  const xs = D.rows.filter((r) => !rN(r.p["1h"])), up = xs.slice().sort((a, b) => b.p["1h"] - a.p["1h"]).slice(0, 8), dn = xs.slice().sort((a, b) => a.p["1h"] - b.p["1h"]).slice(0, 8);
  return `<section class="card"><div class="row"><div class="label" style="margin:0">Top movers</div><span class="sub">1h · trực tiếp · top 250</span></div>
    <div class="rdhot">${[...up, ...dn].map((r) => `<button class="rdhc ${r.p["1h"] >= 0 ? "in" : "out"}" data-rpop="${esc(r.sym)}">${logo(r.img, r.sym, 22)}<b>${esc(r.sym)}</b><span>${esc(fPx(r.gia))} ${r.p["1h"] >= 0 ? "▲" : "▼"} ${Math.abs(r.p["1h"]).toFixed(2)}%</span></button>`).join("")}</div>
    <button class="btn ghost" data-rview="bub" style="width:100%;margin-top:8px">Xem Bubbles →</button></section>`;
}

// ô chọn token cho các trang theo từng token (mặc định LINK như ảnh A1Radar); can = chỉ token có trang chi tiết
function tkSel(can) {
  const ds = RADAR.tokens.filter((t) => !can || hasCT(t.sym)).map((t) => t.sym);
  const sym = ds.includes(tkCur()) ? tkCur() : ds.includes("LINK") ? "LINK" : ds[0];
  return {sym, html: `<div class="rdpks">${tkPick("tk", sym, {can})}</div>`};
}
// ---------- ô chọn token gõ để tìm (10/12/2026, thay ô thả xuống) ----------
// key = khoá RD (tk / gmCmp) · can = chỉ token có trang chi tiết · ext = cho tìm thêm token ngoài danh sách (CoinGecko, trang Gem Radar)
const PK = {q: {}, opt: {}, cg: {}, cgLoad: {}, timer: null};
function tkPick(key, cur, o = {}) {
  PK.opt[key] = o;
  const t = RADAR.tokens.find((x) => x.sym === cur), q = PK.q[key] || "";
  const dang = o.extTk ? o.extTk.sym : t ? t.sym : "";
  const ph = o.none ? (dang ? `Đang so với ${dang}` : "🔍 Gõ token để so sánh") : "🔍 Gõ mã / tên token";
  return `<div class="rdpk"><span class="sub">${esc(o.label || "Token")}</span><div class="rdpkw">
      <input class="inp" type="search" data-rpk="${key}" id="rdpk_${key}" placeholder="${esc(ph)}" value="${esc(q)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-label="${esc(o.label || "Token")}">
      ${o.none && dang && !q ? `<button class="rdpkx" data-rpkx="${key}" aria-label="Bỏ so sánh">✕</button>` : ""}
      <div class="rdpkl" id="rdpkl_${key}"${q.trim() ? "" : " hidden"}>${q.trim() ? pkList(key) : ""}</div></div></div>`;
}
function pkHits(q, can) {                  // token theo dõi khớp chữ gõ: trùng mã → đầu mã → đầu tên → chứa trong mã / tên
  q = q.trim().toLowerCase();
  if (!q) return [];
  const sc = (t) => { const a = t.sym.toLowerCase(), n = (t.ten || "").toLowerCase();
    return a === q ? 0 : a.startsWith(q) ? 1 : n.startsWith(q) ? 2 : a.includes(q) ? 3 : n.includes(q) ? 4 : 9; };
  return RADAR.tokens.filter((t) => !can || hasCT(t.sym)).map((t) => [sc(t), t]).filter((x) => x[0] < 9)
    .sort((a, b) => a[0] - b[0] || a[1].hang - b[1].hang).slice(0, 8).map((x) => x[1]);
}
function pkList(key) {
  const o = PK.opt[key] || {}, q = (PK.q[key] || "").trim(), hits = pkHits(q, o.can);
  let h = o.go ? hits.map((t) => `<button class="rdpkr" ${hasCT(t.sym) ? "data-rsym" : "data-rpop"}="${esc(t.sym)}">${logo(t.img, t.sym, 22)}<span class="rdpkn"><b>${esc(t.sym)}</b><span class="sub">${esc(t.ten)} · #${t.hang}</span></span>
      <span class="rdpkm"><b>${fPx(t.gia)}</b> <span class="${rcls(t.c24)}">${fPct(t.c24)}</span><span class="sub">GEM <b style="color:${scoreColor(t.diem.GEM)}">${rsc(t.diem.GEM)}</b> · ${gemN(t)}/7 điểm có số</span></span></button>`).join("")
    : hits.map((t) => `<button class="rdpkr" data-rpkv="${key}" data-rval="${esc(t.sym)}">${logo(t.img, t.sym, 22)}<b>${esc(t.sym)}</b><span class="sub">${esc(t.ten)} · #${t.hang}</span></button>`).join("");
  if (o.ext && q.length >= 2) {
    const k = q.toLowerCase(), R = PK.cg[k];
    if (R && R.err) h += `<div class="rdpkh">Không tìm thêm được trên CoinGecko (${esc(R.err)})</div>`;
    else if (R) {
      const ids = new Set(RADAR.tokens.map((t) => t.id).filter(Boolean)), ten = new Set(RADAR.tokens.map((t) => t.sym + "|" + (t.ten || "").toLowerCase()));
      const xs = R.ds.filter((c) => !ids.has(c.id) && !ten.has(c.sym + "|" + c.ten.toLowerCase())).slice(0, 8);
      if (xs.length) h += `<div class="rdpkh">Ngoài danh sách Smart Money theo dõi · chỉ có giá, chưa có 7 tín hiệu</div>`
        + xs.map((c) => `<button class="rdpkr" ${o.go ? "data-rgem" : "data-rpke"}="${esc(c.id)}">${logo(c.img, c.sym, 22)}<b>${esc(c.sym)}</b><span class="sub">${esc(c.ten)}${c.hang ? " · #" + c.hang : ""}</span></button>`).join("");
    } else h += `<div class="rdpkh"><span class="spin" style="width:10px;height:10px;display:inline-block;vertical-align:-1px"></span> Đang tìm thêm trên CoinGecko…</div>`;
  }
  if (!h) h = `<div class="rdpkh">Không có token nào khớp “${esc(q)}”${o.can ? " trong danh sách có trang chi tiết" : ""}</div>`;
  return h;
}
// ô tra cứu coin chung (19/12/2026, chủ duyệt): gõ mã / tên → vào thẳng trang coin; coin ★ yêu thích + coin vừa xem bấm 1 lần
function tkFind() {
  PK.opt.go = {ext: true, go: true};
  const q = PK.q.go || "";
  const chip = (s) => { const t = RADAR.tokens.find((x) => x.sym === s);
    return t && hasCT(s) ? `<button class="chip rdgo${RD.sym === s ? " on" : ""}" data-rsym="${esc(s)}">${logo(t.img, s, 18)}${esc(s)}</button>` : ""; };
  const fav = (RD.fav || []).map(chip).filter(Boolean).slice(0, 12), rec = (RD.rec || []).filter((s) => !isFav(s)).map(chip).filter(Boolean);
  return `<section class="card rdfind"><div class="rdpk"><div class="rdpkw">
      <input class="inp" type="search" data-rpk="go" id="rdpk_go" placeholder="🔍 Tra cứu coin: gõ mã hoặc tên" value="${esc(q)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-label="Tra cứu coin">
      <div class="rdpkl" id="rdpkl_go"${q.trim() ? "" : " hidden"}>${q.trim() ? pkList("go") : ""}</div></div></div>
    ${fav.length || rec.length ? `<div class="rdgos">${fav.length ? `<span class="sub">★</span>${fav.join("")}` : ""}${rec.length ? `<span class="sub">Vừa xem</span>${rec.join("")}` : ""}</div>` : ""}</section>`;
}
const backBtn = () => `<button class="back" data-rback="1">‹ ${esc((RD_PAGE[RD.view] || {n: "Smart Money"}).n)}</button>`;
function goCoin(sym, tab) {                // mở trang coin (từ ô tra cứu, bảng, biểu đồ, thẻ AI…) + ghi "vừa xem"
  const sub = !RD.sym && !RD.pop;
  RD.sym = sym; RD.pop = null; RD.more = false; PK.q.go = "";
  if (tab) RD.ttab = tab;
  RD.rec = [sym, ...(RD.rec || []).filter((x) => x !== sym)].slice(0, 8);
  rdSave(); render(); navPush(sub); window.scrollTo(0, 0);
}
function pkShow(key) {                     // chỉ vẽ lại khung gợi ý (không vẽ cả trang để khỏi mất bàn phím)
  const box = document.getElementById("rdpkl_" + key);
  if (!box) return;
  const q = (PK.q[key] || "").trim();
  box.hidden = !q; box.innerHTML = q ? pkList(key) : "";
}
function pkCloseAll() {
  Object.keys(PK.q).forEach((k) => {
    if (!PK.q[k]) return;
    PK.q[k] = ""; pkShow(k);
    const el = document.getElementById("rdpk_" + k); if (el) el.value = "";
  });
}
function pkCgSearch(key, q) {              // tìm token ngoài danh sách theo dõi (CoinGecko /search)
  const k = q.trim().toLowerCase();
  if (k.length < 2 || PK.cg[k] || PK.cgLoad[k]) return;
  PK.cgLoad[k] = fetch("https://api.coingecko.com/api/v3/search?query=" + encodeURIComponent(k))
    .then((r) => { if (!r.ok) throw new Error("lỗi " + r.status); return r.json(); })
    .then((j) => { PK.cg[k] = {ds: (j.coins || []).filter((c) => c && c.id && c.symbol).slice(0, 25)
      .map((c) => ({id: c.id, sym: String(c.symbol).toUpperCase(), ten: String(c.name || c.id), hang: c.market_cap_rank, img: c.large || c.thumb}))}; })
    .catch((e) => { PK.cg[k] = {err: e.message || "mất mạng"}; })
    .finally(() => { delete PK.cgLoad[k]; if ((PK.q[key] || "").trim().toLowerCase() === k) pkShow(key); });
}
// token ngoài danh sách (Gem Radar): giá, vốn hoá, % thay đổi lấy trực tiếp CoinGecko
const EXT = {}, EXT_LOAD = {};
function extLoad(id) {
  if (EXT_LOAD[id] || (EXT[id] && Date.now() - EXT[id].luc < LIVE_GAP)) return;
  EXT_LOAD[id] = fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(id)}&price_change_percentage=24h,7d,30d`)
    .then((r) => { if (!r.ok) throw new Error("CoinGecko trả lỗi " + r.status); return r.json(); })
    .then((xs) => { const c = (xs || [])[0]; if (!c) throw new Error("CoinGecko không có số của token này");
      EXT[id] = {luc: Date.now(), t: {id, sym: String(c.symbol || "").toUpperCase(), ten: c.name || id, img: c.image, hang: c.market_cap_rank, gia: c.current_price,
        c24: c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h, c7: c.price_change_percentage_7d_in_currency,
        c30: c.price_change_percentage_30d_in_currency, mcap: c.market_cap, vol: c.total_volume}}; })
    .catch((e) => { EXT[id] = {luc: Date.now(), err: e.message || "mất mạng", t: (EXT[id] || {}).t}; })
    .finally(() => { delete EXT_LOAD[id]; rdRender(); });
}
// trang theo token: ô chọn + nội dung (chờ tệp chi tiết nếu chưa tải)
function tkPage(title, sub, body) {
  const S = tkSel(true);
  if (!S.sym) return `<section class="card"><div class="label">${esc(title)}</div><p class="empty">Chưa có token đủ dữ liệu</p></section>`;
  const t = RADAR.tokens.find((x) => x.sym === S.sym), D = ctOf(S.sym);
  return `<section class="card"><div class="label">${esc(title)}</div><div class="sub">${sub}</div>${S.html}</section>` + (D ? body(t, D) : ctWait());
}
const fDate = (d) => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "–";

// ---------- Trending Sectors (màn A1Radar): 150 nhóm ngành theo biến động vốn hoá 7D / 30D / 90D / 180D ----------
function viewTS() {
  const xs = RADAR.ts || [];
  if (!xs.length) return `<section class="card"><div class="label">Trending Sectors</div>
    <p class="sub" style="margin:8px 0 0">Chưa có số Trending Sectors cho bản này (danh mục ngành CoinGecko lấy ở bước thị trường${RADAR.tt_cu ? ", sáng nay bước này lỗi" : ""}). Có số ở lượt gom kế tiếp lấy được danh mục – trong lúc chờ, xem dòng tiền theo ngành ở trang Sector Momentum.</p></section>`;
  const w = ["7", "30", "90", "180"].includes(RD.tsW) ? RD.tsW : "30", k = "c" + w;
  const f = ["all", "nganh", "he"].includes(RD.tsF) ? RD.tsF : "all", q = (RD.tsQ || "").trim().toLowerCase();
  const pool = xs.filter((x) => f === "all" || (f === "he") === !!x.he);
  const ranked = pool.filter((x) => !rN(x[k])).sort((a, b) => b[k] - a[k]);
  const top = ranked.slice(0, 15).map((x) => ({...x, sym: x.id, lab: x.ten}));
  const uoc = (x, n) => (x.uoc || []).includes(n) ? "≈" : "";
  const rows = pool.filter((x) => !q || x.ten.toLowerCase().includes(q)).sort((a, b) => (rN(b[k]) ? -1e9 : b[k]) - (rN(a[k]) ? -1e9 : a[k]));
  // treemap ngành (tài liệu A1Radar · Sector Performance): ô = vốn hoá ngành, màu = % đổi vốn hoá; đậm nhất khi |%| ≥ 5
  const tw = ["1", "7", "30"].includes(RD.tmW) ? RD.tmW : "1", tk_ = "c" + tw;
  const tmx = pool.filter((x) => x.mcap > 0 && !rN(x[tk_])).sort((a, b) => b.mcap - a.mcap);
  const tmap = squarify(tmx.map((x) => ({x, a: x.mcap})), 0, 0, 100, 100).map(({it, x: l, y, w, h}) => { const r = it.x, v = r[tk_], al = 0.3 + 0.7 * Math.min(1, Math.abs(v) / 5), big = Math.min(w, h) > 9;
    return `<button class="rdtm ${v >= 0 ? "in" : "out"}" style="left:${l.toFixed(3)}%;top:${y.toFixed(3)}%;width:${w.toFixed(3)}%;height:${h.toFixed(3)}%;--al:${al.toFixed(2)}" data-rset="tsQ" data-rval="${esc(r.ten)}"
      title="${esc(r.ten)} · vốn hoá ${esc(fUsd(r.mcap))} · ${tw === "30" ? "1M" : tw + "D"} ${esc(uoc(r, +tw) + fPct(v, 2))}">${big ? `<b style="font-size:11px">${esc(r.ten)}</b><span>${esc(uoc(r, +tw) + fPct(v, 1))}</span>` : ""}</button>`; }).join("");
  const cell = (x, n) => rN(x["c" + n]) ? `<span class="sub">–</span>` : `<span class="${rcls(x["c" + n])}"${String(n) === w ? ` style="font-weight:700"` : ""}>${uoc(x, n)}${fPct(x["c" + n], 2)}</span>`;
  return `<section class="card"><div class="row"><div class="label" style="margin:0">Trending Sectors</div>${seg("tsW", w, [["7", "7D"], ["30", "30D"], ["90", "90D"], ["180", "180D"]])}</div>
    <div class="sub">Xếp hạng các nhóm ngành theo biến động vốn hoá trong khoảng thời gian đã chọn</div>
    <div class="row" style="margin-top:10px"><div><b>Biến động vốn hoá theo nhóm ngành</b><div class="sub">Top 15 · ${w}D</div></div>${seg("tsF", f, [["all", "Tất cả"], ["nganh", "Nhóm ngành"], ["he", "Hệ sinh thái"]])}</div>
    ${ranked.length ? topBars(top, "tsSel", (r) => r[k], (v) => fPct(v, 1), (r) => `<b>${esc(r.ten)}</b> · Vốn hoá <b>${fUsd(r.mcap)}</b> · ${w}D <b class="${rcls(r[k])}">${uoc(r, +w)}${fPct(r[k], 2)}</b> · #${ranked.indexOf(ranked.find((x) => x.id === r.id)) + 1} / ${ranked.length}${ranked.length < pool.length ? ` ngành có số ${w}D (tổng ${pool.length})` : ""}`)
      : `<p class="empty">Chưa đủ lịch sử ${w} ngày – đang dựng ngầm từ vốn hoá các coin thành viên</p>`}</section>
  <section class="card"><b>Bản đồ vốn hoá & hiệu suất ngành</b><div class="sub">Ô to = vốn hoá ngành lớn · xanh tăng / đỏ giảm · bấm ô để lọc bảng bên dưới</div>${seg("tmW", tw, [["1", "1D"], ["7", "7D"], ["30", "1M"]])}
    ${tmx.length ? `<div class="rdtmap" style="aspect-ratio:100/100">${tmap}</div>` : `<p class="empty">Chưa có số ${tw === "30" ? "1M" : tw + "D"} của các ngành</p>`}
    ${info("A1Radar vẽ ô theo FDV ngành; CoinGecko miễn phí chỉ cho vốn hoá lưu hành của ngành nên ô ở đây theo vốn hoá. Chưa có khung 1H (CoinGecko không có % 1 giờ theo ngành). Các ngành chồng nhau (một coin nằm trong nhiều ngành) giống A1Radar. “≈” = % ước tính khi chưa đủ lịch sử, như bảng dưới.")}</section>
  <section class="card"><input class="inp" type="search" data-rq="tsQ" id="rdTsQ" placeholder="Tìm nhóm ngành…" value="${esc(RD.tsQ || "")}" autocomplete="off">
    <div class="sub" style="margin:6px 0">Hiển thị ${rows.length} nhóm ngành</div>
    <div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Nhóm ngành</th><th>Tổng vốn hoá</th><th>7D</th><th>30D</th><th>90D</th><th>180D</th></tr>
    ${rows.map((x, i) => `<tr><td>${i + 1}</td><td><span class="rdtk">${(x.top3 || []).map((u) => `<img src="${esc(u)}" alt="" width="16" height="16" loading="lazy" style="border-radius:50%">`).join("")}<b>${esc(x.ten)}</b></span>${rN(x.loi) ? "" : `<div class="sub" style="color:var(--amber)">⚠ CoinGecko đổi vốn hoá ${fPct(x.loi, 1)} trong 1 ngày, giá coin thành viên không đổi tương ứng – chờ số ổn định</div>`}</td>
      <td>${fUsd(x.mcap)}</td><td>${cell(x, 7)}</td><td>${cell(x, 30)}</td><td>${cell(x, 90)}</td><td>${cell(x, 180)}</td></tr>`).join("")}</table></div>
    ${info("Vốn hoá là số CoinGecko của từng nhóm ngành (150 nhóm vốn hoá lớn nhất, bỏ stablecoin và token bọc / cầu nối). 7D / 30D / 90D / 180D = vốn hoá hôm nay so với vốn hoá đã ghi n ngày trước (1D ở bản đồ = so với hôm qua); số vốn hoá một ngày bị CoinGecko ghi lệch rồi về lại (vd RWA 14/12/2026 tụt 43% rồi về lại) được bỏ, không dùng làm mốc; những ngày trước khi bắt đầu ghi được dựng lại từ vốn hoá lịch sử của các coin chiếm ≥ 90% vốn hoá nhóm (CoinGecko). “≈” = chưa có lịch sử, tạm tính % giá trọng số vốn hoá của top 100 coin trong nhóm. “–” = đang dựng lịch sử, có dần sau các lượt chạy.")}
    ${nguonDong("CoinGecko (coins/categories, biểu đồ vốn hoá từng coin)")}</section>`;
}

// ---------- Token Unlock (màn A1Radar): tổng quan + bảng tiến độ mở khoá, đợt kế tiếp ----------
function conLai(ts) {
  if (!ts) return "–";
  const s = ts - Date.now() / 1000;
  if (s <= 0) return "đang mở";
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  return d ? `${d}d ${String(h).padStart(2, "0")}h` : `${h}h ${String(m).padStart(2, "0")}m`;
}
const ngayTs = (s) => fDate(new Date(s * 1000).toISOString().slice(0, 10));
const dotLon = (U) => U.l_t ? `<div class="sub">mở đều mỗi ngày, đợt lớn ${ngayTs(U.l_t).slice(0, 5)}${rN(U.l_mc) ? "" : ": " + U.l_mc.toFixed(2) + "%"}</div>` : "";
const dotDen = (U) => U.k_den && ngayTs(U.k_den) !== ngayTs(U.k_t) ? `<div class="sub">mở dần tới ${ngayTs(U.k_den).slice(0, 5)}</div>` : "";
function viewUnlock() {
  const all = RADAR.tokens.filter((t) => t.unk), now = Date.now() / 1000;
  const f = ["all", "Mở khóa đều", "Mở khóa theo đợt"].includes(RD.ukF) ? RD.ukF : "all", q = (RD.ukQ || "").trim().toUpperCase();
  const deu = all.filter((t) => t.unk.loai === "Mở khóa đều").length, dot = all.length - deu;
  const n7 = all.filter((t) => t.unk.usd7 > 0), n30 = all.filter((t) => t.unk.usd30 > 0);
  const s7 = n7.reduce((s, t) => s + t.unk.usd7, 0), s30 = n30.reduce((s, t) => s + t.unk.usd30, 0);
  const big = all.filter((t) => t.unk.k_t && t.unk.k_t - now <= 7 * 86400 && t.unk.k_usd).sort((a, b) => b.unk.k_usd - a.unk.k_usd)[0];
  const tk = RD.ukTop === "7" || RD.ukTop === "30" ? RD.ukTop : "";
  const topL = tk ? all.filter((t) => t.unk["usd" + tk] > 0).sort((a, b) => b.unk["usd" + tk] - a.unk["usd" + tk]).slice(0, 10) : [];
  const rows = all.filter((t) => (f === "all" || t.unk.loai === f) && (!q || t.sym.includes(q) || (t.ten || "").toUpperCase().includes(q)))
    .sort((a, b) => (a.unk.k_t || 9e15) - (b.unk.k_t || 9e15));
  return `<section class="card"><div class="label">Token Unlock</div><div class="sub">Theo dõi tiến độ phân bổ token theo lịch vesting và đợt mở khoá tiếp theo của từng token</div>
    <div class="row" style="margin-top:10px"><b>Tổng quan mở khoá token</b></div>
    ${seg("ukTop", tk, [["", "Ẩn"], ["7", "Các đợt mở khoá lớn nhất · 7D"], ["30", "Các đợt mở khoá lớn nhất · 30D"]])}
    ${tk ? rkList(topL, (t, i) => rkRow(t, i, `<b>${fUsd(t.unk["usd" + tk])}</b>`, `${rN(t.mcap) ? "" : (100 * t.unk["usd" + tk] / t.mcap).toFixed(2) + "% vốn hoá · "}${esc(t.unk.loai.replace("khóa", "khoá"))}`, "khac"), "Không có đợt mở khoá") : ""}
    <div class="grid2" style="margin-top:8px"><div class="tile rdbl"><div class="k">Số token được theo dõi</div><div class="v">${all.length}</div><div class="k">Mở khoá đều ${deu} · Mở khoá theo đợt ${dot}</div></div>
      <div class="tile rdbl"><div class="k">Mở khoá trong 7 ngày tới</div><div class="v" style="color:var(--amber)">${fUsd(s7)}</div><div class="k">${n7.length} token</div></div>
      <div class="tile rdbl"><div class="k">Mở khoá trong 30 ngày tới</div><div class="v">${fUsd(s30)}</div><div class="k">${n30.length} token</div></div>
      <div class="tile rdbl"><div class="k">Lớn nhất trong 7 ngày tới</div>${big ? `<div class="v"><span class="rdtk">${logo(big.img, big.sym, 20)}${esc(big.sym)}</span> <span class="ok">${fUsd(big.unk.k_usd)}</span></div><div class="k">còn ${conLai(big.unk.k_t)} · ${rN(big.unk.k_mc) ? "–" : big.unk.k_mc.toFixed(2) + "%"} vốn hoá</div>` : `<div class="v">–</div>`}</div></div></section>
  <section class="card"><input class="inp" type="search" data-rq="ukQ" id="rdUkQ" placeholder="Tìm token" value="${esc(RD.ukQ || "")}" autocomplete="off">
    ${pills("ukF", f, [["all", "Tất cả", all.length], ["Mở khóa đều", "Mở khoá đều", deu], ["Mở khóa theo đợt", "Mở khoá theo đợt", dot]])}
    <div class="sub">Hiển thị ${rows.length} / ${all.length} token</div>
    <div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Token</th><th>Vốn hoá</th><th>Giá</th><th>Nguồn cung lưu hành</th><th>Tiến độ mở khoá</th><th>Đợt mở khoá tiếp theo</th><th>Còn ↑</th><th>% vốn hoá</th><th>Loại</th></tr>
    ${rows.map((t) => { const U = t.unk, dm = U.da_mo || 0, ck = U.con_khoa || 0;
      return `<tr${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}" data-rtab="khac"` : ""}><td>${t.hang}</td><td><span class="rdtk">${logo(t.img, t.sym, 20)}<span><b>${esc(t.sym)}</b><div class="sub">${esc(t.ten || "")}</div></span></span></td>
        <td>${fUsd(t.mcap)} ${capChip(t)}</td><td>${fPx(t.gia)}</td><td>${t.gia ? fAmt(t.mcap / t.gia) : "–"}</td>
        <td><div class="rdprog"><i style="width:${Math.min(100, dm)}%"></i><b style="width:${Math.min(100 - Math.min(100, dm), ck)}%"></b></div><div class="sub">${rN(U.da_mo) ? "–" : dm.toFixed(1) + "% đã mở khoá"} · ${rN(U.con_khoa) ? "–" : ck.toFixed(1) + "% còn khoá"}</div></td>
        <td>${U.k_usd ? `<b>${fUsd(U.k_usd)}</b><div class="sub">${fAmt(U.k_n)} ${esc(t.sym)}</div>` : "–"}</td><td><b>${conLai(U.k_t)}</b>${dotDen(U)}${dotLon(U)}</td><td>${rN(U.k_mc) ? "–" : U.k_mc.toFixed(2) + "%"}</td><td><span class="rdcap">${esc((U.loai || "").replace("khóa", "khoá"))}</span></td></tr>`; }).join("")}</table></div>
    ${info("Lịch mở khoá theo DefiLlama emissions (cả đợt lớn lẫn phần mở đều mỗi ngày). Mở khoá đều = token có lịch mở đều hằng ngày (đợt kế tiếp là phần mở của ngày mai 00:00 UTC); Mở khoá theo đợt = chỉ có các đợt lớn; các phần mở cách nhau trong 3 ngày được cộng thành một đợt. Tiến độ = % tổng cung đã mở / % còn khoá theo lịch DefiLlama (đã mở chưa chắc đã lưu hành: phần dự án còn giữ vẫn tính là đã mở). Giá trị USD = lượng token × giá hiện tại.")}
    ${nguonDong("DefiLlama emissions, CoinGecko (giá, vốn hoá)")}</section>`;
}

// ---------- Unlock Risk Index (tài liệu A1Radar): nhóm rủi ro theo FDV / vốn hoá ----------
const BAC_CLS = {"An toàn": "dm-ok", "Trung bình": "dm-wait", "Cao": "dm-bad", "Cực cao": "dm-bad"};
const BAC_MO = {"An toàn": "1–1,5× · > 70% tổng cung đang lưu hành", "Trung bình": "1,5–3× · 35–70% lưu hành", "Cao": "3–5× · 20–35% lưu hành", "Cực cao": "> 5× · dưới 20% lưu hành"};
function viewUR() {
  const all = RADAR.tokens.filter((t) => !rN(t.fdv_mc) && t.bac_mk), f = BAC_MO[RD.urF] ? RD.urF : "all";
  const dem = {}; all.forEach((t) => { dem[t.bac_mk] = (dem[t.bac_mk] || 0) + 1; });
  const rows = all.filter((t) => f === "all" || t.bac_mk === f).sort((a, b) => b.fdv_mc - a.fdv_mc);
  return `<section class="card"><div class="label">Unlock Risk Index</div><div class="sub">Phân nhóm mức pha loãng tiềm năng của token theo tỷ lệ FDV / vốn hoá</div>
    <div class="grid2" style="margin-top:10px">${Object.keys(BAC_MO).map((b) => `<button class="tile rdbl${f === b ? " on" : ""}" data-rset="urF" data-rval="${f === b ? "all" : b}" aria-pressed="${f === b}"><div class="k">${chipC(b, BAC_CLS[b])}</div><div class="v">${dem[b] || 0}</div><div class="k">${esc(BAC_MO[b])}</div></button>`).join("")}</div></section>
  <section class="card">${pills("urF", f, [["all", "Tất cả", all.length], ...Object.keys(BAC_MO).map((b) => [b, b, dem[b] || 0])])}
    ${rows.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Token</th><th>Vốn hoá</th><th>FDV</th><th>FDV / MC</th><th>Mức rủi ro</th><th>Mở khoá 30 ngày</th></tr>
      ${rows.map((t) => `<tr${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}" data-rtab="khac"` : ""}><td>${t.hang}</td><td>${tkCell(t)}</td><td>${fUsd(t.mcap)} ${capChip(t)}</td><td>${fUsd(t.mcap * t.fdv_mc)}</td>
        <td><b>${t.fdv_mc.toFixed(2)}×</b></td><td>${chipC(t.bac_mk, BAC_CLS[t.bac_mk])}</td><td>${rN(t.unl30) ? "–" : t.unl30.toFixed(2) + "% lưu hành"}</td></tr>`).join("")}</table></div>` : `<p class="empty">Chưa có FDV</p>`}
    ${info("FDV / MC = vốn hoá pha loãng hoàn toàn ÷ vốn hoá lưu hành. Ngưỡng theo tài liệu A1Radar: 1–1,5× An toàn · 1,5–3× Trung bình · 3–5× Cao · > 5× Cực cao. Càng cao = càng nhiều token chưa ra thị trường, áp lực xả khi mở khoá càng lớn. Xem thêm Token Unlock để biết thời điểm từng đợt.")}
    ${nguonDong("CoinGecko (FDV, vốn hoá), DefiLlama emissions")}</section>`;
}

// ---------- Countertrend vs BTC (màn A1Radar): số ngày token tăng khi BTC giảm ----------
const CT_BAND = [["all", "Tất cả", 1, 1e9], ["100", "Top 100", 1, 100], ["300", "Top 101 - 300", 101, 300], ["500", "Top 301 - 500", 301, 500],
                 ["1000", "Top 501 - 1000", 501, 1000], ["1001", "> 1001", 1001, 1e9]];
function viewCT() {
  const all = RADAR.tokens.filter((t) => t.sym !== "BTC" && t.ct && t.ct.d90), B = CT_BAND.find(([v]) => v === RD.ctB) || CT_BAND[0], q = (RD.ctQ || "").trim().toUpperCase();
  const so = (t) => t.ct.d90[0], btc = RADAR.tokens.find((t) => t.sym === "BTC") || {};
  const nhieu = all.slice().sort((a, b) => so(b) - so(a))[0], top100 = all.filter((t) => t.hang <= 100).sort((a, b) => so(b) - so(a))[0];
  const tang = all.filter((t) => !rN(t.c24)).sort((a, b) => b.c24 - a.c24)[0], hai = all.filter((t) => t.vn2 && t.vn2.length === 2 && t.vn2[0] && t.vn2[1]).length;
  const rows = all.filter((t) => t.hang >= B[2] && t.hang <= B[3] && (!q || t.sym.includes(q) || (t.ten || "").toUpperCase().includes(q))).sort((a, b) => so(b) - so(a) || a.hang - b.hang);
  const the = (k, v, s) => `<div class="tile rdbl"><div class="k">${k}</div><div class="v">${v}</div><div class="k">${s}</div></div>`;
  return `<section class="card"><div class="label">Countertrend vs BTC</div><div class="sub">Tìm token tăng khi BTC giảm, xếp hạng theo số ngày biến động ngược chiều BTC</div>
    <div class="grid2" style="margin-top:10px">${the("BITCOIN", `<span class="${rcls(btc.c24)}">${fPct(btc.c24, 2)}</span>`, fPx(btc.gia))}
      ${the("NHIỀU NGÀY NGƯỢC CHIỀU NHẤT", nhieu ? `${so(nhieu)} ngày` : "–", nhieu ? `${esc(nhieu.sym)} · ${esc(nhieu.ten || "")}` : "")}
      ${the("DẪN ĐẦU TRONG TOP 100", top100 ? `${so(top100)} ngày` : "–", top100 ? `${esc(top100.sym)} · #${top100.hang} ${esc(top100.ten || "")}` : "")}
      ${the("TĂNG MẠNH NHẤT TRONG 24 GIỜ", tang ? `<span class="${rcls(tang.c24)}">${fPct(tang.c24, 2)}</span>` : "–", tang ? `${esc(tang.sym)} · ${esc(tang.ten || "")}` : "")}
      ${the("CŨNG NGƯỢC CHIỀU BTC HÔM QUA", `${hai} token`, "Ngược BTC hai ngày liên tiếp")}</div></section>
  <section class="card"><input class="inp" type="search" data-rq="ctQ" id="rdCtQ" placeholder="Tìm token" value="${esc(RD.ctQ || "")}" autocomplete="off">
    ${pills("ctB", B[0], CT_BAND.map(([v, n, a, z]) => [v, n, all.filter((t) => t.hang >= a && t.hang <= z).length]))}
    ${rows.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Token</th><th>Vốn hoá</th><th>Giá</th><th>Khối lượng 24 giờ</th><th>24h</th><th>Số ngày ngược chiều BTC</th></tr>
      ${rows.map((t) => `<tr${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}" data-rtab="flow"` : ""}><td>${t.hang}</td><td><span class="rdtk">${logo(t.img, t.sym, 20)}<b>${esc(t.sym)}</b> <span class="sub">${esc(t.ten || "")}</span></span></td>
        <td>${fUsd(t.mcap)} ${capChip(t)}</td><td>${fPx(t.gia)}</td><td>${fUsd(t.vol)}</td><td class="${rcls(t.c24)}">${fPct(t.c24, 2)}</td><td><b>${so(t)}</b></td></tr>`).join("")}</table></div>` : `<p class="empty">Không có token trong nhóm hạng này (Smart Money đang theo dõi top ${RADAR.tokens.length} vốn hoá)</p>`}
    ${info("Số ngày ngược chiều BTC = số ngày trong 90 ngày gần nhất mà giá đóng cửa BTC giảm so với hôm trước còn token lại tăng (nến ngày Binance spot, 00:00 UTC). “Hai ngày liên tiếp” = token ngược chiều BTC cả hôm qua lẫn hôm kia.")}
    ${nguonDong("Binance spot (nến ngày), CoinGecko (vốn hoá, khối lượng)")}</section>`;
}

// ---------- Volume Momentum Divergence (màn A1Radar, theo token): tổng quan tín hiệu + giá và khối lượng tô màu ngày có tín hiệu ----------
// 4 tín hiệu VMD theo tài liệu A1Radar, thứ tự ưu tiên tô màu cột: đột biến > tăng liên tiếp > xu hướng tăng tỷ lệ > ngược BTC
// (tài liệu: "cột màu xanh lá thể hiện Volume Spike")
const VMD_TH = [[1, "Khối lượng đột biến", "#16a34a"], [2, "Tỷ lệ tăng liên tiếp từ 3 ngày", "#8b5cf6"], [4, "Xu hướng tăng tỷ lệ", "#f59e0b"], [8, "Ngược xu hướng BTC", "#0ea5e9"]];
function viewVMD() {
  return tkPage("Volume Momentum Divergence", "Đối chiếu khối lượng giao dịch với vốn hoá để nhận diện các đợt đột biến và xu hướng động lượng", (t, D) => {
    const C = D.chuoi || {}, d = C.d || [], vv = C.vv || [], mfi = C.mfi || [], c = C.c || [], n = d.length, vn = D.vn || [];
    if (!n || !vv.length) return `<section class="card"><p class="empty">Chưa có chuỗi khối lượng cho ${esc(t.sym)}</p></section>`;
    const vf = d.map((_, i) => ((C.vf || [])[i] || 0) | (vn.length === n && vn[i] ? 8 : 0));   // bit 8: token tăng khi BTC giảm
    const idx = (b) => vf.map((x, i) => (x & b) ? i : -1).filter((i) => i >= 0);
    const r = mfi[n - 1], m30 = mfi.slice(-30).filter((x) => !rN(x)), tb30 = m30.reduce((s, x) => s + x, 0) / (m30.length || 1);
    const W = 600, H = 220, Hv = 70, bw = W / n, vmx = Math.max(...vv.map((x) => x || 0), 1), cs = c.filter((x) => !rN(x)), lo = Math.min(...cs), hi = Math.max(...cs);
    let s = "";
    vv.forEach((v, i) => { const th = VMD_TH.find(([b]) => vf[i] & b), col = th ? th[2] : "#c3ccd6", hh = (v || 0) / vmx * Hv;
      s += `<rect x="${(i * bw).toFixed(2)}" y="${(H - hh).toFixed(1)}" width="${Math.max(bw * 0.8, 0.6).toFixed(2)}" height="${hh.toFixed(1)}" fill="${col}"/>`; });
    const pts = c.map((x, i) => rN(x) ? null : `${(i * bw + bw / 2).toFixed(1)},${(6 + (1 - (x - lo) / ((hi - lo) || 1)) * (H - Hv - 16)).toFixed(1)}`).filter(Boolean);
    s += `<polyline points="${pts.join(" ")}" fill="none" stroke="#3b6fe0" stroke-width="2"/>`;
    d.forEach((x, i) => { s += `<rect x="${(i * bw).toFixed(2)}" y="0" width="${bw.toFixed(2)}" height="${H}" fill="transparent" data-tip="${esc(fDate(x))} · Giá ${esc(fPx(c[i]))} · KL ${esc(fUsd(vv[i], 2))} · Vol/MC ${rN(mfi[i]) ? "–" : (100 * mfi[i]).toFixed(2) + "%"}${VMD_TH.filter(([b]) => vf[i] & b).map(([, ten]) => " · " + ten).join("")}"/>`; });
    const tile = ([b, ten, col]) => { const xs = idx(b), dv = b === 1 ? "lần" : "ngày";
      return `<div class="tile rdbl"><div class="k">${ten}</div><div class="v" style="color:${col}">${xs.length} <span class="sub">${dv}</span></div><div class="k">Lần gần nhất ${xs.length ? fDate(d[xs[xs.length - 1]]) : "–"}</div></div>`; };
    return `<section class="card"><div class="label">Tổng quan tín hiệu</div><div class="grid2">${VMD_TH.map(tile).join("")}
        <div class="tile rdbl"><div class="k">Tỷ lệ Vol/MC</div><div class="v">${rN(r) ? "–" : (100 * r).toFixed(2) + "%"}</div><div class="k">${rN(r) || !tb30 ? "" : `<span class="${rcls(r - tb30)}">${fPct(100 * (r / tb30 - 1), 2)}</span> so với trung bình 30 ngày`}</div></div></div></section>
      <section class="card"><div class="row"><span class="rdtk">${logo(t.img, t.sym, 26)}<b>${esc(t.sym)} — Giá và khối lượng giao dịch</b></span></div>
        <div class="sub">Giá và khối lượng giao dịch (USD) theo ngày; cột được tô màu là ngày có tín hiệu</div>
        <div class="row" style="margin-top:8px;align-items:flex-end"><div><div class="sub">Giá mới nhất</div><b class="big" style="font-size:24px">${fPx(t.gia)}</b> <span class="${rcls(t.c30)}">${fPct(t.c30, 2)}</span> <span class="sub">30 ngày</span></div>
          <div style="text-align:right"><div class="sub">Vốn hoá <b>${fUsd(t.mcap)}</b></div><div class="sub">KL ngày gần nhất <b>${fUsd(vv[n - 1])}</b></div></div></div>
        ${chartWrap(`<svg viewBox="0 0 ${W} ${H + 16}" class="rdsvg" role="img" aria-label="Giá và khối lượng ${esc(t.sym)}">${s}<line class="rdx" x1="0" x2="0" y1="0" y2="${H}" stroke="#0d1b2a" stroke-dasharray="3 3" visibility="hidden"/>
          <text x="2" y="12" class="rdax">${esc(fPx(hi))}</text><text x="2" y="${H + 13}" class="rdax">${esc(fDate(d[0]))}</text><text x="${W - 2}" y="${H + 13}" class="rdax" text-anchor="end">${esc(fDate(d[n - 1]))}</text></svg>`)}
        <div class="legend">${VMD_TH.map(([, ten, col]) => `<span><i class="dot" style="background:${col}"></i>${ten}</span>`).join("")}<span><i class="dot" style="background:#3b6fe0"></i>Giá</span></div>
        ${info("Vol/MC = khối lượng 24h ÷ vốn hoá (CoinGecko). 4 tín hiệu theo tài liệu A1Radar: (1) Khối lượng đột biến: khối lượng ngày ≥ 2 × trung bình 30 ngày và ≥ 2 × trung bình 90 ngày trước đó; (2) Tỷ lệ tăng liên tiếp từ 3 ngày: Vol/MC tăng 3 ngày liền; (3) Xu hướng tăng tỷ lệ: trung bình 7 ngày của Vol/MC trên trung bình 30 ngày và trung bình 30 ngày cao hơn 7 ngày trước; (4) Ngược xu hướng BTC: giá đóng cửa token tăng trong ngày BTC giảm. Ngày có nhiều tín hiệu tô theo thứ tự ưu tiên của tài liệu: đột biến > tăng liên tiếp > xu hướng tăng tỷ lệ > ngược BTC. A1Radar không công bố ngưỡng số nên các ngưỡng trên là QBK tự đặt; số đếm trên " + n + " ngày có trên biểu đồ.")}
        ${nguonDong("CoinGecko (khối lượng, vốn hoá theo ngày), Binance (giá đóng cửa BTC và token)")}</section>`;
  });
}

// Mua / bán ròng theo vùng giá: tính ngay trên trình duyệt từ nến Binance (taker buy) – số luôn mới
const NBR = {}, NBR_LOAD = {};
const NBR_KHUNG = {"1d": ["5m", 288, "1 ngày · nến 5 phút"], "7d": ["1h", 168, "7 ngày · nến 1 giờ"], "30d": ["4h", 180, "30 ngày · nến 4 giờ"]};
function nbrLoad(sym, r) {
  const key = sym + "|" + r;
  if (NBR_LOAD[key]) return;
  const [iv, n] = NBR_KHUNG[r];
  NBR_LOAD[key] = fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${encodeURIComponent(sym)}USDT&interval=${iv}&limit=${n}`)
    .then((x) => { if (!x.ok) throw new Error("Binance trả lỗi " + x.status); return x.json(); })
    .then((ks) => { NBR[key] = {ks, luc: Date.now()}; })
    .catch((e) => { NBR[key] = {err: e.message || String(e)}; })
    .finally(() => { NBR_LOAD[key] = null; rdRender(); });
}
function viewNBR() {
  const TS = tkSel(false), sym = TS.sym, r = NBR_KHUNG[RD.nbrR] ? RD.nbrR : "7d";
  const key = sym + "|" + r, D = NBR[key];
  let h = `<section class="card"><div class="label">Net Buy/Sell Volume · Net by Price Range – ${esc(sym)}USDT</div>
    <div class="sub">So sánh khối lượng mua ròng và bán ròng theo từng vùng giá trên cặp giao dịch spot với USDT</div>${TS.html}
    ${seg("nbrR", r, [["1d", "1D"], ["7d", "7D"], ["30d", "30D"]])}`;
  if (!D || (D.luc && Date.now() - D.luc > 5 * 60e3 && !NBR_LOAD[key])) nbrLoad(sym, r);   // số cũ hơn 5 phút: lấy lại
  if (!D) return h + `<div class="row" style="justify-content:flex-start;gap:10px;margin:10px 0"><div class="spin"></div><b>Đang lấy nến Binance…</b></div></section>`;
  if (D.err) return h + `<p class="sub">Không lấy được nến Binance (${esc(D.err)}).</p><button class="btn ghost" data-rnbrx="${esc(key)}" style="width:100%">Thử lại</button></section>`;
  const ks = D.ks.map((k) => ({h: +k[2], l: +k[3], c: +k[4], q: +k[7], tb: +k[10]})).filter((k) => k.q > 0);
  if (ks.length < 10) return h + `<p class="empty">Chưa đủ nến cho ${esc(sym)}</p></section>`;
  const lo = Math.min(...ks.map((k) => k.l)), hi = Math.max(...ks.map((k) => k.h)), nb = 24, st = (hi - lo) / nb || 1;
  const bins = Array.from({length: nb}, (_, b) => ({a: lo + st * b, z: lo + st * (b + 1), mua: 0, ban: 0}));
  ks.forEach((k) => { const tp = (k.h + k.l + k.c) / 3, b = Math.min(nb - 1, Math.max(0, Math.floor((tp - lo) / st)));
    bins[b].mua += k.tb; bins[b].ban += k.q - k.tb; });
  const p = ks[ks.length - 1].c, pb = Math.min(nb - 1, Math.max(0, Math.floor((p - lo) / st)));
  const net = bins.map((b) => b.mua - b.ban), mx = Math.max(...net.map(Math.abs), 1), tong = net.reduce((a, x) => a + x, 0);
  const duoi = net.slice(0, pb + 1), tren = net.slice(pb);
  const sb = duoi.indexOf(Math.max(...duoi)), rb = pb + tren.indexOf(Math.min(...tren));
  h += `<div class="grid2"><div class="tile"><div class="k">Mua − bán chủ động (${esc(NBR_KHUNG[r][2])})</div><div class="v">${signed(tong, fUsd)}</div></div>
      <div class="tile"><div class="k">Giá hiện tại</div><div class="v">${fPx(p)}</div></div>
      <div class="tile"><div class="k">Hỗ trợ (mua ròng lớn nhất dưới giá)</div><div class="v ok" style="font-size:13px">${net[sb] > 0 ? `${fPx(bins[sb].a)} – ${fPx(bins[sb].z)}` : "–"}</div></div>
      <div class="tile"><div class="k">Kháng cự (bán ròng lớn nhất trên giá)</div><div class="v bad" style="font-size:13px">${net[rb] < 0 ? `${fPx(bins[rb].a)} – ${fPx(bins[rb].z)}` : "–"}</div></div></div>
    <div class="rdpr">${bins.map((b, j) => j).reverse().map((j) => { const v = net[j], w = Math.abs(v) / mx * 50;
      return `<div class="rdprr${j === pb ? " now" : ""}"><span>${fPx(bins[j].a)}</span><span class="rdbrc mid"><i class="${v >= 0 ? "in" : "out"}" style="${v >= 0 ? "left" : "right"}:50%;width:${Math.max(w, v ? 0.6 : 0).toFixed(1)}%"></i></span><span class="${rcls(v)}">${v ? (v > 0 ? "+" : "−") + fUsd(Math.abs(v), 1) : "–"}</span></div>`; }).join("")}</div>
    ${info("Mỗi nến lấy giá điển hình (cao + thấp + đóng) ÷ 3 để xếp vào 1 trong 24 vùng giá; mua ròng = khối lượng mua chủ động − bán chủ động (USD). Vùng mua ròng lớn dưới giá = hỗ trợ, bán ròng lớn trên giá = kháng cự. Dòng tô đậm = vùng giá hiện tại. Gồm cả nến đang chạy.")}
    ${`<p class="sub" style="margin:8px 0 0">Nguồn: Binance spot ${esc(sym)}USDT, lấy trực tiếp lúc ${new Date(D.luc).toLocaleTimeString("vi-VN", {hour: "2-digit", minute: "2-digit"})}</p>`}</section>`;
  return h;
}

// Elite Whale Radar (màn A1Radar): token được nhóm ví lớn nắm giữ – giá trị, số ví, trung bình mỗi ví, tỷ trọng nguồn cung
function viewElite() {
  const key = RD.elK === "tb" ? "tb" : "gia_tri", f = CAP_OPT.some(([v]) => v === RD.elC) ? RD.elC : "all";
  const all = RADAR.tokens.filter((t) => t.elite && t.elite.gia_tri > 0).sort((a, b) => b.elite[key] - a.elite[key]);
  const rows = all.filter((t) => f === "all" || t.cap === f);
  const mxp = Math.max(...rows.map((t) => t.elite.pct || 0), 1e-9);
  // tổng quan + biểu đồ phân tán + thay đổi số dư 24h (tài liệu A1Radar · Strategic Capital Analytics)
  const tong = all.reduce((a, t) => a + t.elite.gia_tri, 0), pcts = all.map((t) => t.elite.pct).filter((x) => !rN(x));
  const c24 = all.filter((t) => !rN(t.elite.n1)), n24 = c24.reduce((a, t) => a + t.elite.n1, 0);
  const p24 = (t) => t.elite.gia_tri - t.elite.n1 > 0 ? 100 * t.elite.n1 / (t.elite.gia_tri - t.elite.n1) : null;   // % số dư đổi (cùng giá hiện tại)
  const top = (sign) => c24.filter((t) => sign * t.elite.n1 > 0).sort((a, b) => sign * (b.elite.n1 - a.elite.n1)).slice(0, 5);
  const tb24 = (xs, cls) => xs.length ? `<table class="tbl rdtbl"><tr><th>Token</th><th>24H</th><th>Giá trị</th><th>Thay đổi</th></tr>${xs.map((t) => `<tr${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}" data-rtab="holder"` : ""}><td>${tkCell(t)}</td>
      <td class="${cls}">${rN(p24(t)) ? "–" : fPct(p24(t))}</td><td>${fUsd(t.elite.gia_tri)}</td><td>${signed(t.elite.n1, fUsd)}</td></tr>`).join("")}</table>` : `<p class="empty">Không có token</p>`;
  const sc = all.filter((t) => t.mcap > 0 && t.elite.gia_tri > 0), W = 600, Hs = 240, pad = 34;
  let sv = "";
  if (sc.length) {
    const lx = sc.map((t) => Math.log10(t.mcap)), ly = sc.map((t) => Math.log10(t.elite.gia_tri));
    const x0 = Math.floor(Math.min(...lx)), x1 = Math.ceil(Math.max(...lx)) + (Math.ceil(Math.max(...lx)) === Math.floor(Math.min(...lx)) ? 1 : 0);
    const y0 = Math.floor(Math.min(...ly)), y1 = Math.ceil(Math.max(...ly)) + (Math.ceil(Math.max(...ly)) === Math.floor(Math.min(...ly)) ? 1 : 0);
    const px = (v) => pad + (v - x0) / (x1 - x0) * (W - pad - 8), py = (v) => 8 + (y1 - v) / (y1 - y0) * (Hs - 30);
    for (let e = x0; e <= x1; e++) sv += `<line x1="${px(e).toFixed(1)}" x2="${px(e).toFixed(1)}" y1="8" y2="${Hs - 22}" stroke="#eef1f5"/><text x="${px(e).toFixed(1)}" y="${Hs - 8}" class="rdax" text-anchor="middle">${fUsd(10 ** e, 0)}</text>`;
    for (let e = y0; e <= y1; e++) sv += `<line x1="${pad}" x2="${W - 8}" y1="${py(e).toFixed(1)}" y2="${py(e).toFixed(1)}" stroke="#eef1f5"/><text x="${pad - 3}" y="${(py(e) + 3).toFixed(1)}" class="rdax" text-anchor="end">${fUsd(10 ** e, 0)}</text>`;
    const vmx = Math.max(...sc.map((t) => t.elite.gia_tri));
    sc.slice().sort((a, b) => b.elite.gia_tri - a.elite.gia_tri).forEach((t) => {      // chấm lớn vẽ trước, chấm nhỏ nằm trên
      const r = 3 + 9 * Math.sqrt(t.elite.gia_tri / vmx), cx = px(Math.log10(t.mcap)), cy = py(Math.log10(t.elite.gia_tri));
      sv += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${CAP_COL[t.cap] || "#5b8def"}" fill-opacity=".75" stroke="#fff"${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}" data-rtab="holder" style="cursor:pointer"` : ""}><title>${esc(t.sym)} · vốn hoá ${esc(fUsd(t.mcap))} · giá trị nắm giữ ${esc(fUsd(t.elite.gia_tri))} · ${t.elite.so_vi} ví</title></circle>`;
    });
  }
  return `<section class="card"><div class="grid3"><div class="tile"><div class="k">Giá trị nắm giữ</div><div class="v">${fUsd(tong)}</div><div class="k">${all.length} token</div></div>
      <div class="tile"><div class="k">Tỷ trọng TB</div><div class="v">${pcts.length ? (pcts.reduce((a, x) => a + x, 0) / pcts.length).toFixed(2) + "%" : "–"}</div><div class="k">% nguồn cung lưu hành</div></div>
      <div class="tile"><div class="k">Thay đổi 24H</div><div class="v ${rcls(n24)}">${c24.length ? signed(n24, fUsd) : "–"}</div><div class="k">tổng mua / bán ròng</div></div></div></section>
  ${sc.length ? `<section class="card"><div class="label">Biểu đồ phân tích</div><div class="sub">Mỗi chấm là một token · trục ngang vốn hoá, trục dọc giá trị nhóm ví lớn đang giữ (thang log) · chấm to = giá trị lớn · bấm chấm để xem holder</div>
    <svg viewBox="0 0 ${W} ${Hs}" class="rdsvg" role="img" aria-label="Vốn hoá và giá trị nắm giữ của nhóm ví lớn">${sv}</svg>
    <div class="legend">${CAP_OPT.filter(([v]) => v !== "all" && sc.some((t) => t.cap === v)).map(([v, n]) => `<span><i class="dot" style="background:${CAP_COL[v]}"></i>${esc(n)}</span>`).join("")}</div></section>` : ""}
  <section class="card"><div class="label">Thay đổi số dư 24H</div><div class="sub">Token nhóm ví lớn mua vào / bán ra nhiều nhất trong ngày gần nhất (USD theo giá hiện tại)</div>
    <div class="rd2t"><div><div class="khoi ok">↑ Top tăng (dòng tiền vào)</div>${tb24(top(1), "ok")}</div><div><div class="khoi bad">↓ Top giảm (dòng tiền ra)</div>${tb24(top(-1), "bad")}</div></div></section>
  <section class="card"><div class="row"><div class="label" style="margin:0">Token có giá trị nắm giữ lớn nhất</div><span class="sub">Được theo dõi <b>${all.length}</b></span></div>
    <div class="sub">Hạng 1–${Math.min(15, all.length)} trong ${all.length} token được theo dõi · bấm cột để xem</div>
    ${seg("elK", key, [["gia_tri", "Giá trị"], ["tb", "Trung bình mỗi ví"]])}
    ${topBars(all.slice(0, 15), "elSel", (t) => t.elite[key], (v) => fUsd(v, 0),
      (t) => `<b>${esc(t.ten)}</b> · Giá trị nắm giữ <b>${fUsd(t.elite.gia_tri)}</b> · Số ví <b>${t.elite.so_vi}</b> · Trung bình mỗi ví <b>${fUsd(t.elite.tb)}</b> · Vốn hoá <b>${fUsd(t.mcap)}</b>`)}</section>
  <section class="card"><div class="label">Tài sản nắm giữ của ví lớn</div>
    ${pills("elC", f, CAP_OPT.map(([v, n]) => [v, n, v === "all" ? all.length : all.filter((t) => t.cap === v).length]))}
    ${rows.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Token</th><th>Vốn hoá</th><th>Giá trị nắm giữ</th><th>Tỷ trọng nắm giữ</th><th>Giá</th><th>Số ví</th><th>TB mỗi ví</th><th>Ròng 7 ngày</th></tr>
      ${rows.map((t, i) => `<tr${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}" data-rtab="holder"` : ""}><td>${i + 1}</td><td>${tkCell(t)}</td><td>${fUsd(t.mcap)} ${capChip(t)}</td>
        <td><b>${fUsd(t.elite.gia_tri)}</b></td><td><span class="rdpct"><span class="rdbar"><i style="width:${(100 * (t.elite.pct || 0) / mxp).toFixed(1)}%;background:#5b8def"></i></span>${rN(t.elite.pct) ? "–" : t.elite.pct.toFixed(2) + "%"}</span></td>
        <td>${fPx(t.gia)}</td><td>${t.elite.so_vi}</td><td>${fUsd(t.elite.tb)}</td><td>${signed(t.elite.n7, fUsd)}</td></tr>`).join("")}</table></div>`
      : `<p class="empty">Chưa token nào có ví quỹ / MM trong top holder</p>`}
    ${info("Nhóm ví lớn = ví quỹ đầu tư, nhà tạo lập thị trường (MM) và tổ chức có nhãn công khai (Wintermute, Jump Trading, Fasanara…) nằm trong top 1000 ví nắm giữ token; bot MEV đã bỏ. Giá trị = số dư × giá hiện tại; tỷ trọng = % nguồn cung lưu hành. Lưu ý: A1Radar dùng danh sách ví riêng không công bố, nên token và số ví ở đây không trùng với A1Radar.")}
    ${viCanhBao()}${nguonDong("nhãn ví mở (eth-labels), top holder on-chain")}</section>`;
}

// ---------- Accumulation Strength Index (tài liệu A1Radar): tổng quan · bản đồ sức tích luỹ 0–100% theo vốn hoá · bảng ----------
// mức theo tài liệu: 80–100% Rất mạnh · 60–80% Mạnh · 30–60% Trung bình · 10–30% Yếu · 0–10% Rất yếu
const ACC_BAC = [[80, "Rất mạnh", "#0a7f57"], [60, "Mạnh", "#2fb37a"], [30, "Trung bình", "#e0a526"], [10, "Yếu", "#f08a3c"], [-1, "Rất yếu", "#dc2626"]];
const accPct = (t) => 100 * t.acc.diem;
const accBac = (p) => ACC_BAC.find(([lo]) => p >= lo) || ACC_BAC[ACC_BAC.length - 1];
function viewAcc() {
  const all = RADAR.tokens.filter((t) => t.acc && !rN(t.acc.diem)), cap = CAP_OPT.slice(1).some(([v]) => v === RD.acC) ? RD.acC : "LARGE";
  const by = RD.acK === "rong" ? "rong" : "diem", f = CAP_OPT.some(([v]) => v === RD.acF) ? RD.acF : "all", q = (RD.acQ || "").trim().toUpperCase();
  const tb = all.reduce((s, t) => s + accPct(t), 0) / (all.length || 1);
  const n7 = all.reduce((s, t) => s + (t.acc.u7 || 0), 0), soVi = all.reduce((s, t) => s + (t.acc.so_vi || 0), 0);
  const demBac = ACC_BAC.map(([, n, c]) => [n, c, all.filter((t) => accBac(accPct(t))[1] === n).length]);
  const W = 600, H = 260, pl = 34, pb = 22, ms = all.filter((t) => t.mcap > 0).map((t) => Math.log10(t.mcap));
  const lo = Math.floor(Math.min(...ms, 8)), hi = Math.ceil(Math.max(...ms, 9)), px = (m) => pl + (Math.log10(m) - lo) / ((hi - lo) || 1) * (W - pl - 8);
  // trục dọc: điểm 0–1, hoặc dòng tiền ròng 24H (thang log hai phía quanh 0, vì số lệch nhau hàng nghìn lần)
  const sl = (v) => Math.sign(v) * Math.log10(1 + Math.abs(v) / 1e3);
  const yv = (t) => by === "rong" ? t.acc.u1 : accPct(t);
  const ym = Math.max(1, ...all.map((t) => Math.abs(sl(t.acc.u1 || 0)))) * 1.08;
  const py = by === "rong" ? (v) => 8 + (1 - (sl(v || 0) + ym) / (2 * ym)) * (H - pb - 8) : (v) => 8 + (1 - v / 100) * (H - pb - 8);
  const col = (t) => by === "rong" ? ((t.acc.u1 || 0) > 0 ? "#16a34a" : (t.acc.u1 || 0) < 0 ? "#dc2626" : "#94a3b8") : accBac(accPct(t))[2];
  let s = "";
  if (by === "rong") {
    s += `<line x1="${pl}" x2="${W}" y1="${py(0).toFixed(1)}" y2="${py(0).toFixed(1)}" stroke="var(--ink)" stroke-opacity=".35"/><text x="${pl - 4}" y="${(py(0) + 3).toFixed(1)}" class="rdax" text-anchor="end">0</text>`;
    for (let e = 4; e <= 12; e += 2) { if (sl(10 ** e) > ym) break;
      [1, -1].forEach((g) => { const y = py(g * 10 ** e).toFixed(1);
        s += `<line x1="${pl}" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-dasharray="2 4"/><text x="${pl - 4}" y="${(+y + 3).toFixed(1)}" class="rdax" text-anchor="end">${g < 0 ? "−" : "+"}${{4: "10K", 6: "1M", 8: "100M", 10: "10B", 12: "1T"}[e]}</text>`; }); }
  } else for (let v = 0; v <= 100; v += 20) s += `<line x1="${pl}" x2="${W}" y1="${py(v).toFixed(1)}" y2="${py(v).toFixed(1)}" stroke="var(--line)" stroke-dasharray="2 4"/><text x="${pl - 4}" y="${(py(v) + 3).toFixed(1)}" class="rdax" text-anchor="end">${v}%</text>`;
  for (let e = lo; e <= hi; e++) s += `<text x="${px(10 ** e).toFixed(1)}" y="${H - 6}" class="rdax" text-anchor="middle">${fUsd(10 ** e, 0)}</text>`;
  all.filter((t) => t.mcap > 0 && !rN(yv(t))).forEach((t) => { const on = t.cap === cap, c = col(t);
    s += `<circle cx="${px(t.mcap).toFixed(1)}" cy="${py(yv(t)).toFixed(1)}" r="${on ? 6 : 3.5}" fill="${c}" fill-opacity="${on ? 0.9 : 0.25}" stroke="${on ? "#0d1b2a" : "none"}" stroke-width=".8"${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}" data-rtab="holder" style="cursor:pointer"` : ""}><title>${esc(t.sym)} · ${by === "rong" ? `ròng 24H ${esc(t.acc.u1 > 0 ? "+" : t.acc.u1 < 0 ? "−" : "")}${esc(fUsd(Math.abs(t.acc.u1)))}` : `sức tích luỹ ${accPct(t).toFixed(1)}%`} · vốn hoá ${esc(fUsd(t.mcap))}</title></circle>`;
    if (on) s += `<text x="${(px(t.mcap) + 7).toFixed(1)}" y="${(py(yv(t)) + 3).toFixed(1)}" class="rdax">${esc(t.sym)}</text>`; });
  const dong = (xs) => xs.reduce((a, t) => a + (t.acc.u1 || 0), 0);
  const top = all.filter((t) => t.acc.u1 > 0).sort((a, b) => b.acc.u1 - a.acc.u1).slice(0, 10);
  const rows = all.filter((t) => (f === "all" || t.cap === f) && (!q || t.sym.includes(q))).sort((a, b) => by === "rong" ? (b.acc.u1 || 0) - (a.acc.u1 || 0) : b.acc.diem - a.acc.diem);
  const kpi = `<section class="card"><div class="label">Tổng quan · 7 ngày</div><div class="grid2 kpi">
      <div class="tile"><div class="k">Tổng token</div><div class="v">${all.length}</div><div class="legend" style="margin-top:4px">${demBac.map(([n, c, k]) => `<span title="${esc(n)}"><i class="dot" style="background:${c}"></i>${k}</span>`).join("")}</div></div>
      <div class="tile"><div class="k">Dòng ròng 7 ngày</div><div class="v">${signed(n7, fUsd)}</div><div class="k">${n7 > 0 ? "Tích luỹ ròng" : n7 < 0 ? "Phân phối ròng" : "Đứng yên"}</div></div>
      <div class="tile"><div class="k">Ví giao dịch hôm qua</div><div class="v">${soVi}</div><div class="k">TB ${(soVi / (all.length || 1)).toFixed(1)} ví / token</div></div>
      <div class="tile"><div class="k">Sức tích luỹ trung bình</div><div class="v" style="color:${accBac(tb)[2]}">${tb.toFixed(1)}%</div><div class="k">${esc(accBac(tb)[1])}</div>${bar(tb, accBac(tb)[2])}</div></div></section>`;
  return kpi + `<section class="card"><div class="row" style="flex-wrap:wrap;gap:8px"><div class="label" style="margin:0">Bản đồ phân phối tích luỹ</div>${seg("acK", by, [["diem", "Sức tích luỹ"], ["rong", "Dòng tiền ròng"]])}</div>
    <div class="sub">Mỗi chấm là một token: trục ngang vốn hoá, trục dọc ${by === "rong" ? "dòng tiền ròng 24H của nhóm ví lớn" : "sức tích luỹ (0–100%) – càng cao nhóm ví lớn gom càng mạnh"}</div>
    <div class="sub" style="margin-top:6px">${by === "rong" ? `Tổng ròng 24H ${signed(dong(all), fUsd)} · nhóm ${esc(cap)} (${all.filter((t) => t.cap === cap).length} token): ${signed(dong(all.filter((t) => t.cap === cap)), fUsd)}` : `Trung bình ${tb.toFixed(1)}% · nhóm ${esc(cap)}: ${all.filter((t) => t.cap === cap).length} token`}</div>
    ${seg("acC", cap, CAP_OPT.slice(1))}
    <svg viewBox="0 0 ${W} ${H}" class="rdsvg" role="img" aria-label="${by === "rong" ? "Dòng tiền ròng 24H theo vốn hoá" : "Điểm tích luỹ theo vốn hoá"}">${s}</svg>
    <div class="sub" style="text-align:center">VỐN HOÁ · THANG LOGARIT${by === "rong" ? " · TRỤC DỌC: USD, THANG LOGARIT HAI PHÍA 0" : ""}</div>
    <div class="legend">${by === "rong" ? `<span><i class="dot" style="background:#16a34a"></i>Gom ròng (tiền vào)</span><span><i class="dot" style="background:#dc2626"></i>Xả ròng (tiền ra)</span><span><i class="dot" style="background:#94a3b8"></i>Đứng yên</span>`
      : ACC_BAC.map(([lo, n, c], i) => `<span><i class="dot" style="background:${c}"></i>${i ? `${Math.max(lo, 0)}–${ACC_BAC[i - 1][0]}%` : "80–100%"} ${n}</span>`).join("")}</div></section>
  <section class="card"><div class="label">Token được nhóm ví lớn mua ròng nhiều nhất · 24H</div><div class="sub">Top 10 token có dòng tiền mua ròng lớn nhất trong 24 giờ · bấm để xem</div>
    ${topBars(top, "acSel", (t) => t.acc.u1, (v) => "+" + fUsd(v, 2), (t) => `<b>${esc(t.sym)}</b> ${esc(t.ten || "")} · 24H ${signed(t.acc.u1, fUsd)} · 7D ${signed(t.acc.u7, fUsd)} · 30D ${signed(t.acc.u30, fUsd)}`)}</section>
  <section class="card"><div class="label">Danh sách token & sức tích luỹ</div><input class="inp" type="search" data-rq="acQ" id="rdAcQ" placeholder="Tìm token" value="${esc(RD.acQ || "")}" autocomplete="off">
    ${pills("acF", f, CAP_OPT.map(([v, n]) => [v, n, v === "all" ? all.length : all.filter((t) => t.cap === v).length]))}
    <div class="sub">Hiển thị ${rows.length} token · xếp theo ${by === "rong" ? "dòng tiền ròng 24H" : "sức tích luỹ"}</div>
    ${rows.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Token</th><th>Phân loại</th><th>Vốn hoá</th><th>Sức tích luỹ</th><th>Số ví</th><th>Ròng 24H</th><th>Ròng 7D</th><th>Ròng 30D</th></tr>
      ${rows.map((t, i) => `<tr${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}" data-rtab="holder"` : ""}><td>${i + 1}</td><td><span class="rdtk">${logo(t.img, t.sym, 20)}<span><b>${esc(t.sym)}</b><div class="sub">${esc(t.ten || "")}</div></span></span></td>
        <td><span class="chip" style="border-color:${accBac(accPct(t))[2]};color:${accBac(accPct(t))[2]}">${esc(accBac(accPct(t))[1])}</span>${t.acc.pha ? `<div class="sub">Pha ${esc(t.acc.pha)}</div>` : ""}</td>
        <td>${fUsd(t.mcap)} ${capChip(t)}</td><td><b style="color:${accBac(accPct(t))[2]}">${accPct(t).toFixed(1)}%</b></td>
        <td>${t.acc.so_vi ?? "–"}</td><td${by === "rong" ? ' style="font-weight:700"' : ""}>${signed(t.acc.u1, fUsd)}</td><td>${signed(t.acc.u7, fUsd)}</td><td>${signed(t.acc.u30, fUsd)}</td></tr>`).join("")}</table></div>` : `<p class="empty">Cần ≥ 30 ngày ảnh chụp holder</p>`}
    ${info("Nhóm ví lớn (đại diện Strategic Capital) = 100 ví nắm giữ nhiều nhất trên chuỗi, đã bỏ ví sàn, hợp đồng, ví giao dịch dày. Sức tích luỹ 0–100% = 100 ÷ (1 + e^−x), x = 0,2 × %1D + 0,5 × %7D + 0,3 × %30D thay đổi số dư của nhóm (50% = đứng yên). Mức theo tài liệu A1Radar: 80–100% Rất mạnh · 60–80% Mạnh · 30–60% Trung bình · 10–30% Yếu · 0–10% Rất yếu. Pha: Tích luỹ (≥ 60% và 7D gom) · Đẩy giá – Giữ (giá 30D > +10%, số dư 7D gần như đứng yên) · Phân phối (≤ 40% và 7D xả). Dòng ròng USD = lượng token nhóm gom / xả mỗi ngày × giá ngày đó. Số ví = số ví trong nhóm có đổi số dư hôm qua. Lưu ý: A1Radar dùng danh sách ví “Strategic Capital” riêng không công bố, nên token và điểm ở đây không trùng A1Radar.")}
    ${viCanhBao()}${nguonDong("ảnh chụp top holder mỗi ngày (Etherscan / Blockscout, Binplorer, Tronscan, Helius)")}</section>`;
}

// ---------- Market Maker Accumulation (màn A1Radar, theo token): chọn khoảng trên biểu đồ → mô phỏng lượng gom, giá vốn, hoà vốn ----------
function viewMM() {
  return tkPage("Market Maker Accumulation", "Mô phỏng quá trình tích luỹ, giá vốn và mức hoà vốn khi giá đi ngang", (t, D) => {
    const C = D.chuoi || {}, N0 = (C.d || []).length;
    if (N0 < 10 || !(C.n || []).length) return `<section class="card"><p class="empty">Chưa đủ chuỗi giá / dòng lệnh cho ${esc(t.sym)}</p></section>`;
    const kh = {"30": 30, "90": 90, "180": 180, "all": N0}[RD.mmK] || 180, n = Math.min(kh, N0), o = N0 - n;
    const d = C.d.slice(o), c = C.c.slice(o), vv = (C.vv || C.q || []).slice(o), vf = (C.vf || []).slice(o), net = C.n.slice(o);
    let a = Math.max(0, Math.min(n - 2, +RD.mmA || 0)), b = Math.max(a + 1, Math.min(n - 1, RD.mmB === "" || RD.mmB === undefined ? n - 1 : +RD.mmB));
    if (RD.mmB === "" || RD.mmB === undefined) { a = Math.max(0, n - 30); b = n - 1; }
    const W = 600, H = 220, Hv = 60, bw = W / n, vmx = Math.max(...vv.map((x) => x || 0), 1), cs = c.filter((x) => !rN(x)), lo = Math.min(...cs), hi = Math.max(...cs);
    let s = `<rect x="${(a * bw).toFixed(1)}" y="0" width="${((b - a + 1) * bw).toFixed(1)}" height="${H}" fill="rgba(59,111,224,.10)"/>`;
    vv.forEach((v, i) => { const f = vf[i] || 0, hh = (v || 0) / vmx * Hv;
      s += `<rect x="${(i * bw).toFixed(2)}" y="${(H - hh).toFixed(1)}" width="${Math.max(bw * 0.8, 0.6).toFixed(2)}" height="${hh.toFixed(1)}" fill="${f & 1 ? VMD_TH[0][2] : f & 2 ? VMD_TH[1][2] : "#c3ccd6"}"/>`; });
    s += `<path d="${pathOf(c, (i) => i * bw + bw / 2, (x) => 6 + (1 - (x - lo) / ((hi - lo) || 1)) * (H - Hv - 16))}" fill="none" stroke="#3b6fe0" stroke-width="2"/>`;
    const run = RD.mmRun === `${t.sym}|${kh}|${a}|${b}`;
    let kq = `<p class="empty">Chưa chạy mô phỏng · chọn khoảng thời gian rồi bấm Mô phỏng</p>`;
    if (run) {
      let tok = 0, muaT = 0, muaU = 0, kl = 0;
      for (let i = a; i <= b; i++) { if (rN(net[i]) || !c[i]) continue; tok += net[i] / c[i]; kl += vv[i] || 0; if (net[i] > 0) { muaT += net[i] / c[i]; muaU += net[i]; } }
      const gv = muaT ? muaU / muaT : null, cr = c.slice(a, b + 1).filter((x) => !rN(x)), bd = cr.length ? (Math.max(...cr) / Math.min(...cr) - 1) * 100 : null, circ = D.circ || (t.gia ? t.mcap / t.gia : null);
      kq = `<div class="grid2"><div class="tile rdbl"><div class="k">Lượng gom ròng ước tính</div><div class="v ${rcls(tok)}">${fAmtS(tok)} ${esc(t.sym)}</div><div class="k">≈ ${fUsd(Math.abs(tok) * (t.gia || 0))} theo giá hiện tại</div></div>
        <div class="tile rdbl"><div class="k">% nguồn cung lưu hành</div><div class="v">${circ ? (100 * tok / circ).toFixed(3) + "%" : "–"}</div></div>
        <div class="tile rdbl"><div class="k">Giá vốn ước tính (= mức hoà vốn)</div><div class="v">${fPx(gv)}</div><div class="k">${gv ? `Giá hiện tại <span class="${rcls(t.gia - gv)}">${fPct(100 * (t.gia / gv - 1), 2)}</span> so với giá vốn` : ""}</div></div>
        <div class="tile rdbl"><div class="k">Biên độ giá trong khoảng</div><div class="v">${rN(bd) ? "–" : bd.toFixed(1) + "%"}</div><div class="k">${rN(bd) ? "" : bd <= 25 ? "Giá đi ngang" : "Giá biến động mạnh – không phải pha đi ngang"}</div></div>
        <div class="tile rdbl"><div class="k">Khối lượng giao dịch trong khoảng</div><div class="v">${fUsd(kl)}</div><div class="k">${b - a + 1} ngày · ${fDate(d[a])} → ${fDate(d[b])}</div></div></div>`;
    }
    return `<section class="card"><div class="row"><span class="rdtk">${logo(t.img, t.sym, 24)}<b>${esc(t.sym)} — Giá và khối lượng giao dịch</b></span>${seg("mmK", String(RD.mmK || "180"), [["30", "1T"], ["90", "3T"], ["180", "6T"], ["all", "Tất cả"]])}</div>
        <div class="sub">Giá và khối lượng theo ngày · kéo hai thanh trượt để chọn khoảng tích luỹ</div>
        <div class="grid2" style="margin-top:8px"><div class="tile"><div class="k">Giá hiện tại</div><div class="v">${fPx(t.gia)} <span class="${rcls(t.c30)}" style="font-size:12px">${fPct(t.c30, 2)}</span> <span class="sub" style="font-size:11px">30 ngày</span></div></div>
          <div class="tile"><div class="k">Vốn hoá</div><div class="v">${fUsd(t.mcap)}</div></div>
          <div class="tile"><div class="k">Khối lượng ngày gần nhất</div><div class="v">${fUsd(vv[n - 1])}</div></div>
          <div class="tile"><div class="k">Nguồn cung lưu hành</div><div class="v">${D.circ ? fAmt(D.circ) : t.gia ? fAmt(t.mcap / t.gia) : "–"} ${esc(t.sym)}</div></div></div>
        <svg viewBox="0 0 ${W} ${H + 14}" class="rdsvg" role="img" aria-label="Giá và khối lượng ${esc(t.sym)}">${s}<text x="2" y="12" class="rdax">${esc(fPx(hi))}</text><text x="2" y="${H + 12}" class="rdax">${esc(fDate(d[0]))}</text><text x="${W - 2}" y="${H + 12}" class="rdax" text-anchor="end">${esc(fDate(d[n - 1]))}</text></svg>
        <label class="rdsel"><span class="sub">Từ ${esc(fDate(d[a]))}</span><input type="range" id="rdMmA" min="0" max="${n - 2}" value="${a}"></label>
        <label class="rdsel"><span class="sub">Đến ${esc(fDate(d[b]))}</span><input type="range" id="rdMmB" min="1" max="${n - 1}" value="${b}"></label>
        <div class="legend"><span><i class="dot" style="background:rgba(59,111,224,.35)"></i>Khoảng đã chọn</span><span><i class="dot" style="background:#c3ccd6"></i>Khối lượng</span><span><i class="dot" style="background:${VMD_TH[0][2]}"></i>Khối lượng đột biến</span><span><i class="dot" style="background:${VMD_TH[1][2]}"></i>Tỷ lệ tăng liên tiếp 3 ngày</span></div>
        <button class="btn" data-rset="mmRun" data-rval="${esc(`${t.sym}|${kh}|${a}|${b}`)}" style="width:100%;margin-top:8px">Mô phỏng</button></section>
      <section class="card"><div class="label">Kết quả mô phỏng</div>${kq}
        ${info("Cách mô phỏng (QBK): mỗi ngày trong khoảng, lượng mua chủ động − bán chủ động trên Binance spot (USD) ÷ giá đóng cửa = lượng token bên mua hấp thụ ròng; cộng dồn ra lượng gom ròng. Giá vốn = tổng USD các ngày mua ròng ÷ tổng token gom được các ngày đó; hoà vốn = giá vốn (chưa tính phí). Biên độ ≤ 25% coi là đi ngang. A1Radar không công bố công thức mô phỏng của họ nên số có thể khác.")}
        ${nguonDong("Binance spot (taker buy / quote volume), CoinGecko (khối lượng, vốn hoá)")}</section>`;
  });
}

// ---------- Holder Flow Index (màn A1Radar, theo token) ----------
function viewHF() {
  return tkPage("Holder Flow Index", "Theo dõi biến động số dư, tích luỹ và phân phối của các nhóm ví theo thứ hạng nắm giữ token", (t, D) => holderCards(t, D, true));
}

// ---------- Clustering Wallets (màn A1Radar, theo token): dòng tiền theo cụm mỗi ngày · bấm cột xem cụm ngày đó ----------
function viewClus() {
  return tkPage("Clustering Wallets Analysis", "Theo dõi các cụm ví mua hoặc bán lượng token tương đồng theo từng ngày", clusBody);
}
function clusBody(t, D) {
    const H = D.holder || {}, S = H.cum_ngay || [];
    if (!D.holder || H.bo) return `<section class="card"><p class="empty">${esc(H.bo || giniWhy(D) || "Chưa có dữ liệu holder")}</p></section>`;
    const w = ["1d", "7d", "30d"].includes(RD.cuW) ? RD.cuW : "1d", days = S.map((x) => x[0]), dSel = days.includes(RD.cuD) ? RD.cuD : days[days.length - 1];
    const W = 600, Hh = 200, mid = 120, n = S.length, bw = W / Math.max(n, 1), mx = Math.max(...S.map((x) => Math.max(x[1], -x[2])), 1e-12);
    const pv = S.map((x) => x[3]).filter((x) => !rN(x)), lo = Math.min(...pv), hi = Math.max(...pv);
    let s = `<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--line)"/>`;
    S.forEach((x, i) => { const hm = x[1] / mx * (mid - 10), hb = -x[2] / mx * (Hh - mid - 4), on = x[0] === dSel;
      if (hm > 0.2) s += `<rect x="${(i * bw + bw * 0.15).toFixed(1)}" y="${(mid - hm).toFixed(1)}" width="${Math.max(bw * 0.7, 1).toFixed(1)}" height="${hm.toFixed(1)}" fill="#16a34a" fill-opacity="${on ? 1 : 0.6}"/>`;
      if (hb > 0.2) s += `<rect x="${(i * bw + bw * 0.15).toFixed(1)}" y="${mid}" width="${Math.max(bw * 0.7, 1).toFixed(1)}" height="${hb.toFixed(1)}" fill="#dc2626" fill-opacity="${on ? 1 : 0.6}"/>`;
      if (on) s += `<rect x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${Hh}" fill="none" stroke="#0d1b2a" stroke-dasharray="3 3"/>`;
      s += `<rect x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${Hh}" fill="transparent" data-rset="cuD" data-rval="${esc(x[0])}" style="cursor:pointer"><title>${esc(fDate(x[0]))} · tích luỹ +${esc(fAmt(x[1]))} · phân phối ${esc(fAmt(x[2]))}</title></rect>`; });
    if (pv.length > 1) s += `<path d="${pathOf(S.map((x) => x[3]), (i) => i * bw + bw / 2, (x) => 6 + (1 - (x - lo) / ((hi - lo) || 1)) * (mid - 20))}" fill="none" stroke="#e8743b" stroke-width="1.8" pointer-events="none"/>`;
    const C = w === "1d" ? (H.cum_ct || {})[dSel] : w === "7d" ? H.cum_7d : H.cum_30d;
    const m = C ? (w === "1d" ? C.m : C.tong_mua) : 0, b = C ? (w === "1d" ? C.b : C.tong_ban) : 0, cm = C ? (w === "1d" ? C.cm : C.so_cum_mua) : 0, cb = C ? (w === "1d" ? C.cb : C.so_cum_ban) : 0;
    const vm = C ? (w === "1d" ? C.vm : C.vi_mua) : 0, vb = C ? (w === "1d" ? C.vb : C.vi_ban) : 0, tot = (m || 0) + (b || 0);
    const bang = (xs, sign) => (xs || []).length ? `<table class="tbl rdtbl"><tr><th>#</th><th>Số lượng token</th><th>Số ví</th><th>Trung bình mỗi ví</th></tr>${xs.map((x, i) => `<tr><td>${String(i + 1).padStart(2, "0")}</td><td class="${sign > 0 ? "ok" : "bad"}">${sign > 0 ? "+" : "−"}${fAmt(Math.abs(x.tong))}</td><td>${x.so_vi}</td><td>${fAmt(Math.abs(x.tong) / x.so_vi)}</td></tr>`).join("")}</table>` : `<p class="empty">Không có cụm</p>`;
    return viLine(H) + `<section class="card"><div class="row"><div class="label" style="margin:0">Dòng tiền theo cụm của ${esc(t.sym)}</div>${seg("cuW", w, [["1d", "1D"], ["7d", "7D"], ["30d", "30D"]])}</div>
        <div class="sub">Tích luỹ nằm trên mốc 0, phân phối nằm dưới. Bấm một cột để xem cụm ví của ngày đó.</div>
        ${n ? `<svg viewBox="0 0 ${W} ${Hh + 14}" class="rdsvg" role="img" aria-label="Dòng tiền theo cụm">${s}<text x="2" y="${Hh + 12}" class="rdax">${esc(fDate(days[0]))}</text><text x="${W - 2}" y="${Hh + 12}" class="rdax" text-anchor="end">${esc(fDate(days[n - 1]))}</text></svg>
          <div class="legend"><span><i class="dot" style="background:#16a34a"></i>Tích luỹ</span><span><i class="dot" style="background:#dc2626"></i>Phân phối</span><span><i class="dot" style="background:#e8743b"></i>Giá</span><span>${n} ngày dữ liệu</span></div>` : `<p class="empty">Đang tính cụm từng ngày – có dần sau các lượt chạy</p>`}
        ${w === "1d" && dSel ? `<div class="sub">Đang chọn · ${esc(fDate(dSel))}</div>` : ""}</section>
      <section class="card"><div class="label">${w === "1d" ? `Các cụm ngày ${esc(fDate(dSel))}` : `Các cụm ${w === "7d" ? "7" : "30"} ngày`}</div><div class="sub">Các ví cùng mua hoặc cùng bán với lượng token tương đồng</div>
        <div class="grid2" style="margin-top:8px"><div class="tile rdbl"><div class="k">TÍCH LŨY</div><div class="v ok">${tot ? (100 * m / tot).toFixed(1) : "0"}%</div><div class="k">${fAmtS(m)} · ${vm} ví</div></div>
          <div class="tile rdbl"><div class="k">PHÂN PHỐI</div><div class="v bad">${tot ? (100 * b / tot).toFixed(1) : "0"}%</div><div class="k">${fAmtS(-b)} · ${vb} ví</div></div>
          <div class="tile"><div class="k">SỐ CỤM</div><div class="v">${(cm || 0) + (cb || 0)}</div></div><div class="tile"><div class="k">SỐ VÍ</div><div class="v">${(vm || 0) + (vb || 0)}</div></div>
          <div class="tile"><div class="k">DÒNG TIỀN RÒNG</div><div class="v ${rcls(m - b)}">${(m - b) >= 0 ? "+" : "−"}${fAmt(Math.abs(m - b))}</div></div><div class="tile"><div class="k">SỐ CỤM MUA : CỤM BÁN</div><div class="v">${cm || 0}:${cb || 0}</div></div></div>
        <div class="rd2t"><div><div class="khoi ok">Cụm mua · ${cm || 0}</div>${bang(C && C.mua, 1)}</div><div><div class="khoi bad">Cụm bán · ${cb || 0}</div>${bang(C && C.ban, -1)}</div></div>
        ${info("Cụm = các ví cùng mua (hoặc cùng bán) đúng cùng một lượng (trùng 4 chữ số có nghĩa) hoặc có nhịp giao dịch 14 ngày giống nhau (Jaccard ≥ 0,6) – dấu hiệu một chủ tách nhiều ví. Tính trên thay đổi số dư mỗi ngày của top 1000 ví (đã bỏ ví sàn, hợp đồng). Số lượng tính bằng " + esc(t.sym) + ".")}
        ${nguonDong(esc(H.nguon || "ảnh chụp top holder mỗi ngày"), H.ngay_anh)}</section>`;
}

// ---------- Holder Momentum (màn A1Radar, theo token): ví đổi số dư nhiều nhất · biến động thứ hạng top 1000 ----------
// Z-score hoạt động on-chain (tài liệu A1Radar, Holder Momentum): địa chỉ hoạt động + số giao dịch chuẩn hoá, so với giá
function zCard(t, D) {
  const C = D.chuoi || {}, d = C.d || [], c = C.c || [], za = C.za || [], zt = C.zt || [];
  const head = `<div class="label">Hoạt động on-chain chuẩn hoá & giá (Z-Score)</div>`;
  if (!za.some((x) => !rN(x)) && !zt.some((x) => !rN(x))) return `<section class="card">${head}<p class="empty">Chưa có số địa chỉ hoạt động / số giao dịch on-chain của ${esc(t.sym)}: nguồn miễn phí (CoinMetrics Community) chỉ có khoảng 130 tài sản.</p></section>`;
  const n = d.length, W = 600, H = 200, bw = W / n, zs = [...za, ...zt].filter((x) => !rN(x)), zm = Math.max(3, ...zs.map(Math.abs));
  const cs = c.filter((x) => !rN(x)), lo = Math.min(...cs), hi = Math.max(...cs);
  const yz = (v) => H / 2 - v / zm * (H / 2 - 8), yp = (v) => 8 + (hi - v) / ((hi - lo) || 1) * (H - 16);
  const line = (xs, y, col, w = 1.6) => { let p = "", on = false;
    xs.forEach((v, i) => { if (rN(v)) { on = false; return; } p += `${on ? "L" : "M"}${(i * bw + bw / 2).toFixed(1)} ${y(v).toFixed(1)}`; on = true; });
    return p ? `<path d="${p}" fill="none" stroke="${col}" stroke-width="${w}"/>` : ""; };
  const zf = (v) => rN(v) ? "–" : (v > 0 ? "+" : "") + v.toFixed(2);
  let svg = [2, -2].map((v) => `<line x1="0" x2="${W}" y1="${yz(v).toFixed(1)}" y2="${yz(v).toFixed(1)}" stroke="#e3e8ee" stroke-dasharray="3 3"/>`).join("")
    + `<line x1="0" x2="${W}" y1="${yz(0)}" y2="${yz(0)}" stroke="#c3ccd6"/>` + line(c, yp, "#e6b800", 1.4) + line(za, yz, "#1f5eff") + line(zt, yz, "#a855f7");
  d.forEach((dd, i) => { svg += `<rect x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" fill="transparent" data-tip="${esc(fDate(dd))} · Giá ${esc(fPx(c[i]))} · Z địa chỉ hoạt động ${zf(za[i])} · Z số giao dịch ${zf(zt[i])}"/>`; });
  const last = (xs) => { for (let i = xs.length - 1; i >= 0; i--) if (!rN(xs[i])) return xs[i]; return null; };
  return `<section class="card">${head}<div class="sub">${n} ngày · Z = độ lệch so với trung bình 90 ngày, tính bằng số lần độ lệch chuẩn</div>
    <div class="grid2" style="margin-top:8px"><div class="tile"><div class="k">Z địa chỉ hoạt động</div><div class="v ${rcls(last(za))}">${zf(last(za))}</div></div>
      <div class="tile"><div class="k">Z số giao dịch</div><div class="v ${rcls(last(zt))}">${zf(last(zt))}</div></div></div>
    ${chartWrap(`<svg viewBox="0 0 ${W} ${H + 16}" class="rdsvg" role="img" aria-label="Z-score hoạt động on-chain và giá ${esc(t.sym)}">${svg}
      <line class="rdx" x1="0" x2="0" y1="0" y2="${H}" stroke="#0d1b2a" stroke-dasharray="3 3" visibility="hidden"/>
      <text x="2" y="${(yz(2) - 2).toFixed(1)}" class="rdax">+2</text><text x="2" y="${(yz(-2) + 10).toFixed(1)}" class="rdax">−2</text>
      <text x="${W - 2}" y="12" class="rdax" text-anchor="end">${fPx(hi)}</text><text x="${W - 2}" y="${H - 2}" class="rdax" text-anchor="end">${fPx(lo)}</text>
      <text x="2" y="${H + 14}" class="rdax">${esc(d[0].slice(5))}</text><text x="${W - 2}" y="${H + 14}" class="rdax" text-anchor="end">${esc(d[n - 1].slice(5))}</text></svg>`)}
    <div class="legend"><span><i class="dot" style="background:#e6b800"></i>Giá</span><span><i class="dot" style="background:#1f5eff"></i>Z địa chỉ hoạt động</span><span><i class="dot" style="background:#a855f7"></i>Z số giao dịch</span></div>
    ${info("Z-score = (số hôm đó − trung bình 90 ngày) ÷ độ lệch chuẩn 90 ngày (cần ít nhất 30 ngày có số). Trên +2 = hoạt động cao bất thường, dưới −2 = thấp bất thường. Tài liệu A1Radar: giá đi ngang mà Z-score địa chỉ hoạt động và số giao dịch tăng vọt → token đang thu hút dòng tiền lớn. A1Radar không công bố cửa sổ tính, 90 ngày là QBK tự đặt. Số của token trên Ethereum đếm giao dịch / địa chỉ của chính token đó.")}
    ${nguonDong("CoinMetrics Community (AdrActCnt, TxCnt), chỉ dùng khi giá CoinMetrics khớp giá Binance")}</section>`;
}
function viewHM() {
  return tkPage("Holder Momentum Analysis", "Theo dõi biến động số dư và thứ hạng của 1.000 ví nắm giữ token hàng đầu", (t, D) => {
    const H = D.holder || {};
    if (!D.holder || H.bo || !H.hm) return `<section class="card"><p class="empty">${esc(H.bo || giniWhy(D) || "Chưa có dữ liệu holder")}</p></section>` + zCard(t, D);
    const w = ["d1", "d7", "d30"].includes(RD.hmW) ? RD.hmW : "d1", M = H.hm[w] || {}, ten = {d1: "1D", d7: "7D", d30: "30D"}[w];
    const li = (xs, sign) => (xs || []).length ? xs.map((x) => `<div class="rdmv"><span class="rk">${x[0] ? "#" + x[0] : "Rời"}</span><div class="rdmvn"><b>${esc(x[2] || "Ví thường")}</b><span class="sub"><code>${esc(x[1])}</code></span></div><b class="${sign > 0 ? "ok" : "bad"}" style="margin-left:auto">${sign > 0 ? "+" : "−"}${fAmt(Math.abs(x[3]))}</b></div>`).join("") : `<p class="empty">–</p>`;
    let h = viLine(H) + `<section class="card"><div class="row"><div class="label" style="margin:0">Biến động số dư lớn nhất của các ví nắm giữ hàng đầu</div>${seg("hmW", w, [["d1", "1D"], ["d7", "7D"], ["d30", "30D"]])}</div>
        <div class="sub">${M.so_ngay > 1 && w === "d1" ? `gộp ${M.so_ngay} ngày` : ten} · ${M.so_ban || 0} + ${M.so_mua || 0} ví</div>
        <div class="grid2" style="margin-top:8px"><div><div class="khoi bad">BÁN · −${fAmt(Math.abs(M.tong_ban || 0))} ${esc(t.sym)}</div>${li(M.ban, -1)}</div>
          <div><div class="khoi ok">MUA · +${fAmt(M.tong_mua || 0)} ${esc(t.sym)}</div>${li(M.mua, 1)}</div></div></section>`;
    const G = H.hang;
    if (G) {
      const p = Math.max(0, +RD.hmP || 0), per = 10, ds = G.ds || [], np = Math.ceil(ds.length / per), pp = Math.min(p, Math.max(0, np - 1));
      h += `<section class="card"><div class="label">Biến động thứ hạng trong top 1.000 ví</div><div class="sub">${esc(fDate(G.tu))} → ${esc(fDate(G.den))}</div>
        <div class="grid2" style="margin-top:8px"><div class="tile"><div class="k">Tăng hạng</div><div class="v ok">${G.tang}</div></div><div class="tile"><div class="k">Giảm hạng</div><div class="v bad">${G.giam}</div></div>
          <div class="tile"><div class="k">Mới vào bảng xếp hạng</div><div class="v">${G.moi}</div></div><div class="tile"><div class="k">Rời top 1.000</div><div class="v">${G.roi}</div></div></div>
        <div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Ví</th><th>Thứ hạng</th><th>Số dư</th><th>Thay đổi</th></tr>
        ${ds.slice(pp * per, pp * per + per).map((x, i) => { const dh = x[1] - x[2];
          return `<tr><td>${pp * per + i + 1}</td><td><code>${esc(x[0])}</code></td><td>#${x[1]}→#${x[2]} <b class="${rcls(dh)}">${dh > 0 ? "▲" : "▼"}${Math.abs(dh)}</b></td><td>${fAmt(x[3])}</td><td class="${rcls(x[4])}">${fAmtS(x[4])}</td></tr>`; }).join("")}</table></div>
        ${np > 1 ? `<div class="rdseg">${Array.from({length: np}, (_, k) => `<button data-rset="hmP" data-rval="${k}" class="${k === pp ? "on" : ""}" aria-pressed="${k === pp}">${k + 1}</button>`).join("")}</div>` : ""}</section>`;
    } else h += `<section class="card"><div class="label">Biến động thứ hạng trong top 1.000 ví</div><p class="empty">Cần 2 ảnh chụp liên tiếp – có từ lượt chụp kế tiếp</p></section>`;
    return h + zCard(t, D) + `<section class="card">${info("Số dư đổi = tổng thay đổi số dư của từng ví trong khung (bỏ ví sàn, hợp đồng, ví giao dịch dày). # = hạng hiện tại trong top 1000; nhãn = tên ví công khai (quỹ, MM…) nếu có. Bảng thứ hạng so ảnh chụp hôm trước với hôm nay, xếp theo số bậc tăng (cuối bảng: tụt nhiều nhất).")}${nguonDong(esc(H.nguon || "ảnh chụp top holder"), H.ngay_anh)}</section>`;
  });
}

// ---------- Daily Net Order Flow (màn A1Radar, theo token): mua ròng / bán ròng mỗi ngày 90 ngày ----------
function viewDNOF() {
  return tkPage("Daily Net Order Flow", "Theo dõi khối lượng mua ròng và bán ròng mỗi ngày trên cặp giao dịch spot với USDT trong 90 ngày gần nhất", (t, D) => netChart(t, D) || `<section class="card"><p class="empty">Chưa có dòng lệnh ${esc(t.sym)}</p></section>`);
}

// ---------- Perp Trades Analysis (màn A1Radar, theo token): lệnh khớp của các ví cá voi Hyperliquid ----------
const PT_TT = {mo: "Mở", tang: "Tăng", giam: "Giảm", dong: "Đóng"};
function viewPerp() {
  return tkPage("Perp Trades Analysis", "So sánh dòng tiền Long / Short và các giao dịch lớn nhất trên thị trường perpetual của Hyperliquid", (t, D) => {
    const P = D.ptr;
    if (!P || !(P.ngay || []).length) return `<section class="card"><p class="empty">Chưa có lệnh của ví cá voi Hyperliquid nào cho ${esc(t.sym)} trong 6 ngày qua (hoặc coin không có perp trên Hyperliquid)</p></section>`;
    const lon = RD.ptL === "1m", kL = lon ? "L1" : "L", kS = lon ? "S1" : "S", z = {n: 0, v: 0, mo: 0, tang: 0, giam: 0, dong: 0, mk: 0, lm: 0};
    const sum = (k) => P.ngay.reduce((a, d) => { const g = (P.d[d] || {})[k] || {}; Object.keys(z).forEach((x) => { a[x] += g[x] || 0; }); return a; }, {...z});
    const L = sum(kL), S = sum(kS), addL = L.mo + L.tang, addS = S.mo + S.tang, lsdi = addL + addS ? (addL - addS) / (addL + addS) : null;
    const nhan = rN(lsdi) ? "–" : lsdi > 0.2 ? "Long chiếm ưu thế" : lsdi < -0.2 ? "Short chiếm ưu thế" : "Cân bằng";
    const dong = (ten, a, b, f) => `<tr><td class="bad">${f(a)}</td><th>${ten}</th><td class="ok">${f(b)}</td></tr>`;
    const W = 600, Hh = 180, mid = 90, n = P.ngay.length, bw = W / n, mx = Math.max(...P.ngay.map((d) => Math.max(((P.d[d] || {})[kL] || {}).v || 0, ((P.d[d] || {})[kS] || {}).v || 0)), 1);
    const dSel = P.ngay.includes(RD.ptD) ? RD.ptD : P.ngay[n - 1];
    let s = `<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--line)"/>`;
    P.ngay.forEach((d, i) => { const l = ((P.d[d] || {})[kL] || {}).v || 0, sh = ((P.d[d] || {})[kS] || {}).v || 0, hl = l / mx * (mid - 6), hs = sh / mx * (mid - 6), on = d === dSel;
      s += `<rect x="${(i * bw + bw * 0.2).toFixed(1)}" y="${(mid - hl).toFixed(1)}" width="${(bw * 0.6).toFixed(1)}" height="${hl.toFixed(1)}" fill="#16a34a" fill-opacity="${on ? 1 : 0.6}"/>
        <rect x="${(i * bw + bw * 0.2).toFixed(1)}" y="${mid}" width="${(bw * 0.6).toFixed(1)}" height="${hs.toFixed(1)}" fill="#dc2626" fill-opacity="${on ? 1 : 0.6}"/>
        <text x="${(i * bw + bw / 2).toFixed(1)}" y="${Hh + 12}" class="rdax" text-anchor="middle">${esc(d.slice(8, 10))}</text>
        <rect x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${Hh}" fill="transparent" data-rset="ptD" data-rval="${esc(d)}" style="cursor:pointer"/>`; });
    const gL = (P.d[dSel] || {})[kL] || {}, gS = (P.d[dSel] || {})[kS] || {};
    const fp = RD.ptP === "S" || RD.ptP === "L" ? RD.ptP : "all", ft = PT_TT[RD.ptT] ? RD.ptT : "all", fk = ["Market", "Limit"].includes(RD.ptK) ? RD.ptK : "all";
    const xs = (P.lon || []).filter((x) => (fp === "all" || x[4] === fp) && (ft === "all" || x[5] === ft) && (fk === "all" || x[9] === fk) && (!lon || x[8] >= 1e6)).sort((a, b) => b[8] - a[8]);
    const pg = Math.max(0, +RD.ptG || 0), per = 10, np = Math.ceil(xs.length / per), pp = Math.min(pg, Math.max(0, np - 1));
    const vi = (a) => a.slice(0, 6) + "…" + a.slice(-4);
    return `<section class="card">${seg("ptL", lon ? "1m" : "all", [["all", "Tất cả lệnh"], ["1m", "Lệnh lớn ≥ $1.0M"]])}
        <div class="grid2"><div class="tile rdbl"><div class="k">MONEY LSDI</div><div class="v ${rcls(lsdi)}">${rN(lsdi) ? "–" : (lsdi > 0 ? "+" : "") + lsdi.toFixed(4)}</div><div class="k">${nhan}</div></div>
          <div class="tile rdbl"><div class="k">TỔNG VỐN GIAO DỊCH</div><div class="v">${fUsd(L.v + S.v)}</div></div>
          <div class="tile rdbl"><div class="k">VỐN ĐỐI ỨNG</div><div class="v">${fUsd(2 * Math.min(L.v, S.v))}</div></div>
          <div class="tile rdbl"><div class="k">NET FORCE</div><div class="v ${rcls(addL - addS)}">${signed(addL - addS, fUsd)}</div><div class="k">Mở + Tăng Long − Mở + Tăng Short</div></div>
          <div class="tile rdbl"><div class="k">LONG / SHORT</div><div class="v">${S.v ? (L.v / S.v).toFixed(2) : "–"}</div><div class="rdlsg"><i style="left:${rN(lsdi) ? 50 : (50 + 50 * lsdi).toFixed(1)}%"></i></div><div class="k" style="display:flex;justify-content:space-between"><span>−1 short</span><span>0</span><span>long +1</span></div></div></div>
        <div class="scrollx"><table class="tbl rdtbl rdvs"><tr><th class="bad">SHORT</th><th></th><th class="ok">LONG</th></tr>
          ${dong("Số lệnh", S.n, L.n, (x) => x)}${dong("Vốn giao dịch", S.v, L.v, (x) => fUsd(x))}${dong("Giá trị trung bình mỗi lệnh", S.n ? S.v / S.n : null, L.n ? L.v / L.n : null, (x) => fUsd(x))}
          ${dong("Mở", S.mo, L.mo, (x) => fUsd(x))}${dong("Tăng", S.tang, L.tang, (x) => fUsd(x))}${dong("Giảm", S.giam, L.giam, (x) => fUsd(x))}${dong("Đóng", S.dong, L.dong, (x) => fUsd(x))}
          ${dong("Market", S.mk, L.mk, (x) => fUsd(x))}${dong("Limit", S.lm, L.lm, (x) => fUsd(x))}</table></div></section>
      <section class="card"><div class="row"><div class="label" style="margin:0">Long và Short theo ngày</div><span class="sub">${n} ngày · UTC</span></div>
        <svg viewBox="0 0 ${W} ${Hh + 16}" class="rdsvg" role="img" aria-label="Long và Short theo ngày">${s}<text x="2" y="10" class="rdax">${esc(fUsd(mx, 1))}</text></svg>
        <div class="tile"><div class="k">${esc(fDate(dSel))}</div><div class="v" style="font-size:14px"><span class="ok">Long ${fUsd(gL.v || 0)}</span> · <span class="bad">Short ${fUsd(gS.v || 0)}</span> · Ròng ${signed((gL.v || 0) - (gS.v || 0), fUsd)}</div><div class="k">${gL.n || 0} lệnh Long · ${gS.n || 0} lệnh Short</div></div></section>
      <section class="card"><div class="label">Các lệnh lớn nhất</div>
        ${pills("ptP", fp, [["L", "Long", (P.lon || []).filter((x) => x[4] === "L").length], ["S", "Short", (P.lon || []).filter((x) => x[4] === "S").length], ["all", "Tất cả"]])}
        ${seg("ptT", ft, [["all", "Tất cả"], ...Object.entries(PT_TT)])}${seg("ptK", fk, [["all", "Tất cả"], ["Market", "Market"], ["Limit", "Limit"]])}
        <div class="sub">${xs.length} lệnh</div>
        ${xs.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Nhà giao dịch</th><th>Thao tác</th><th>Số lượng</th><th>Giá</th><th>Giá trị</th><th>Loại</th><th></th></tr>
          ${xs.slice(pp * per, pp * per + per).map((x, i) => `<tr><td>${pp * per + i + 1}</td><td><b>${esc(x[2] || (x[3] ? "Ví HL · tài khoản " + fUsd(x[3], 1) : "Ví HL"))}</b><div class="sub"><code>${esc(vi(x[1]))}</code></div></td>
            <td><span class="${x[4] === "L" ? "ok" : "bad"}">${x[4] === "L" ? "Long" : "Short"}</span> · ${PT_TT[x[5]]}</td><td>${fAmt(x[6])} ${esc(t.sym)}</td><td>${fPx(x[7])}</td><td><b>${fUsd(x[8])}</b></td><td>${esc(x[9])}</td>
            <td><a href="https://app.hyperliquid.xyz/explorer/address/${esc(x[1])}" target="_blank" rel="noopener">Xem</a></td></tr>`).join("")}</table></div>
          ${np > 1 ? `<div class="rdseg">${Array.from({length: np}, (_, k) => `<button data-rset="ptG" data-rval="${k}" class="${k === pp ? "on" : ""}" aria-pressed="${k === pp}">${k + 1}</button>`).join("")}</div>` : ""}` : `<p class="empty">Không có lệnh phù hợp</p>`}
        ${info(`Nguồn lệnh: ${P.so_vi || "các"} ví lãi mọi lúc cao nhất bảng xếp hạng Hyperliquid (tài khoản ≥ 1 triệu USD), mọi lệnh khớp 6 ngày UTC gần nhất. Thao tác theo vị thế trước / sau lệnh: Mở (từ 0), Tăng, Giảm, Đóng (về 0); lệnh đảo chiều tách thành Đóng + Mở. Market = lệnh khớp ngay (taker), Limit = lệnh chờ. Money LSDI = (vốn Mở + Tăng phe Long − phe Short) ÷ tổng, từ −1 (Short áp đảo) tới +1 (Long áp đảo). Vốn đối ứng (Battle Money) = 2 × phần nhỏ hơn giữa vốn Long và Short. Net Force (tài liệu A1Radar) = vốn Mở + Tăng phe Long − vốn Mở + Tăng phe Short (USD): dương liên tục = phe mua chủ động đẩy giá. Khác A1Radar: họ đọc toàn bộ lệnh của sàn, ở đây chỉ nhóm ví cá voi.`)}
        ${nguonDong("Hyperliquid (userFillsByTime)")}</section>`;
  });
}

const MEFI_CLS = {"Dương": "dm-ok", "Dương chậm lại": "dm-wait", "Âm": "dm-bad"};   // trạng thái đường MEFI (trang token)

// ---------- dùng chung cho các bảng kiểu A1Radar: tìm kiếm · Yêu thích · lọc hạng · trang 50 dòng ----------
const RANK_OPT = [["all", "Tất cả"], ["100", "Top 100"], ["500", "100–500"], ["1000", "500–1000"], ["1001", "1000+"]];
const inRank = (t, f) => f === "100" ? t.hang <= 100 : f === "500" ? t.hang > 100 && t.hang <= 500
  : f === "1000" ? t.hang > 500 && t.hang <= 1000 : f === "1001" ? t.hang > 1000 : true;
const isFav = (s) => (RD.fav || []).includes(s);
const favBtn = (t) => `<button class="rdfav${isFav(t.sym) ? " on" : ""}" data-rfav="${esc(t.sym)}" aria-pressed="${isFav(t.sym)}" aria-label="Yêu thích ${esc(t.sym)}">${isFav(t.sym) ? "★" : "☆"}</button>`;
// ô tìm + nút Yêu thích + hàng lọc hạng; trả về danh sách đã lọc
function listBar(rows, qK, favK, rK, ph) {
  const q = (RD[qK] || "").trim().toLowerCase(), r = RANK_OPT.some(([v]) => v === RD[rK]) ? RD[rK] : "all", fav = RD[favK] === "1";
  const out = rows.filter((t) => inRank(t, r) && (!fav || isFav(t.sym)) && (!q || t.sym.toLowerCase().includes(q) || (t.ten || "").toLowerCase().includes(q)));
  const html = `<div class="row" style="gap:8px;flex-wrap:wrap"><input class="inp" type="search" data-rq="${qK}" id="rd_${qK}" placeholder="${esc(ph || "Tìm kiếm...")}" value="${esc(RD[qK] || "")}" autocomplete="off" style="flex:1;min-width:150px">
      <button class="rdfavb${fav ? " on" : ""}" data-rset="${favK}" data-rval="${fav ? "" : "1"}" aria-pressed="${fav}">${fav ? "★" : "☆"} Yêu thích</button></div>
    ${pills(rK, r, RANK_OPT)}`;
  return {out, html};
}
// chia trang: trả về [dòng của trang, thanh số trang, chỉ số dòng đầu]
function paged(rows, pK, per = 50) {
  const np = Math.max(1, Math.ceil(rows.length / per)), p = Math.min(Math.max(0, +RD[pK] || 0), np - 1);
  const bar = np > 1 ? `<div class="rdscroll">${Array.from({length: np}, (_, k) => `<button data-rset="${pK}" data-rval="${k}" class="${k === p ? "on" : ""}" aria-pressed="${k === p}">${k + 1}</button>`).join("")}</div>` : "";
  const sub = rows.length ? `<div class="sub">Hiển thị ${p * per + 1}–${Math.min(rows.length, p * per + per)} trên ${rows.length} token</div>` : "";
  return [rows.slice(p * per, p * per + per), bar + sub, p * per];
}
const scCell = (v) => `<td><b style="color:${scoreColor(v)}">${rN(v) ? "—" : Math.round(v)}</b></td>`;
const dlt = (v, inv) => rN(v) ? "" : `<span class="${inv ? rcls(-v) : rcls(v)}" style="font-size:12px">${v > 0 ? "▲" : v < 0 ? "▼" : "±"}${Math.abs(Math.round(v))}</span>`;

// biểu đồ radar n cạnh: series [{v: [..], col, dash, fill}]
function radarN(labels, series, vals, inv = []) {   // inv: chỉ số cạnh mà thấp = tốt (tô màu ngược)
  const n = labels.length, cx = 160, cy = 128, R = 92;
  const pt = (k, v) => { const a = -Math.PI / 2 + k * 2 * Math.PI / n, r = R * Math.max(0, Math.min(100, v || 0)) / 100; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const poly = (f) => Array.from({length: n}, (_, k) => pt(k, f(k)).map((x) => x.toFixed(1)).join(",")).join(" ");
  let s = [0.25, 0.5, 0.75, 1].map((f) => `<polygon points="${poly(() => f * 100)}" fill="none" stroke="#e3e8ee"/>`).join("");
  s += labels.map((_, k) => { const [x, y] = pt(k, 100); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#eef1f5"/>`; }).join("");
  series.forEach((S) => { if (S.v.some((x) => !rN(x))) s += `<polygon points="${poly((k) => S.v[k])}" fill="${S.fill || "none"}" stroke="${S.col}" stroke-width="${S.dash ? 1.4 : 2}"${S.dash ? ` stroke-dasharray="${S.dash}"` : ""}/>`; });
  s += labels.map((l, k) => { const [x, y] = pt(k, 124); return `<text x="${x.toFixed(1)}" y="${(y - 2).toFixed(1)}" text-anchor="middle" class="rdpl">${esc(l)}</text><text x="${x.toFixed(1)}" y="${(y + 11).toFixed(1)}" text-anchor="middle" class="rdpl" style="font-weight:700;fill:${scoreColor(inv.includes(k) && !rN(vals[k]) ? 100 - vals[k] : vals[k])}">${rN(vals[k]) ? "—" : Math.round(vals[k])}</text>`; }).join("");
  return `<svg viewBox="0 0 320 262" class="rdsvg" style="max-width:360px;margin:0 auto;display:block" role="img" aria-label="Hồ sơ tín hiệu">${s}</svg>
    <div class="legend" style="justify-content:center">${series.map((S) => `<span><i class="dot" style="background:${S.col}"></i>${esc(S.ten)}</span>`).join("")}</div>`;
}

// ---------- Gem Radar (màn A1Radar): 7 tín hiệu 0–100 · hồ sơ tín hiệu · hiện tại / 7 ngày / 30 ngày trước · bảng token ----------
const GEM_SIG = [["MEFI", "MEFI", "MEFI · mẫu hình"], ["HLD", "HOLDER", "Người nắm giữ"], ["CEX", "SPOT CEX", "Dòng tiền spot CEX"], ["BAND", "BAND", "Dải giá"],
  ["ELITE", "STRAT. CAP", "Strategic capital"], ["CLUS", "CLUSTER", "Clustering wallets"], ["UNLK", "UNLOCK", "Token unlock"]];
const GEM_MA = {MEFI: "MEFI", HLD: "HLD", CEX: "CEX", BAND: "BAND", ELITE: "ELIT", CLUS: "CLUS", UNLK: "UNLK"};
function viewGem() {
  const all = RADAR.tokens.slice().sort((a, b) => a.hang - b.hang);
  if (!all.length) return `<section class="card"><p class="empty">Chưa có dữ liệu</p></section>`;
  const xId = RD.gmExt && !all.some((x) => x.id === RD.gmExt) ? RD.gmExt : null;
  if (RD.gmExt && !xId) { tkSet(all.find((x) => x.id === RD.gmExt).sym); RD.gmExt = null; }
  if (xId) return viewGemExt(xId);
  const t = all.find((x) => x.sym === tkCur()) || all.find((x) => x.sym === "BTC") || all[0];
  const cmp = RD.gmCmp && RD.gmCmp !== t.sym ? all.find((x) => x.sym === RD.gmCmp) : null;
  const cu = t.diem_cu || {}, v0 = GEM_SIG.map(([k]) => t.diem[k]), v7 = GEM_SIG.map(([k]) => (cu["7"] || {})[k]), v30 = GEM_SIG.map(([k]) => (cu["30"] || {})[k]);
  const ser = [{ten: "Hiện tại", v: v0, col: "#1f5eff", fill: "rgba(31,94,255,.16)"}, {ten: "7D", v: v7, col: "#8a97a6", dash: "4 3"}, {ten: "30D", v: v30, col: "#c3ccd6", dash: "2 3"}];
  if (cmp) ser.push({ten: cmp.sym, v: GEM_SIG.map(([k]) => cmp.diem[k]), col: "#e08a00"});
  let h = `<section class="card"><div class="label">Gem Radar</div><div class="sub">Đánh giá từng token qua 7 tín hiệu on-chain và thị trường trên thang điểm 0–100 · cập nhật hằng ngày · ${esc(fDate(RADAR.ngay_nen || RADAR.ngay))}</div>
    <div class="rdpks">${tkPick("tk", t.sym, {ext: true})}${tkPick("gmCmp", cmp ? cmp.sym : "", {label: "So sánh", none: true})}</div>
    <div class="row" style="margin-top:10px;align-items:center"><div class="rdl">${logo(t.img, t.sym, 40)}<div><b style="font-size:17px">${esc(t.ten)}</b>
      <div class="sub">${esc(t.sym)} · #${t.hang} · <b>${fPx(t.gia)}</b> <span class="${rcls(t.c24)}">${fPct(t.c24)}</span></div></div></div>
      <button class="chip" data-rview="mefi">MEFI ↗</button></div>
    <div class="grid2" style="margin-top:10px"><div class="tile"><div class="k">VỐN HÓA</div><div class="v">${fUsd(t.mcap)}</div><div>${capChip(t)}</div></div>
      <div class="tile"><div class="k">KHỐI LƯỢNG 24 GIỜ</div><div class="v">${fUsd(t.vol)}</div></div>
      <div class="tile"><div class="k">BIẾN ĐỘNG GIÁ 7 NGÀY</div><div class="v ${rcls(t.c7)}">${fPct(t.c7)}</div></div>
      <div class="tile"><div class="k">BIẾN ĐỘNG GIÁ 30 NGÀY</div><div class="v ${rcls(t.c30)}">${fPct(t.c30)}</div></div></div></section>
  <section class="card"><div class="label">Hồ sơ tín hiệu</div>${radarN(GEM_SIG.map((g) => g[1]), ser, v0)}
    <div class="scrollx"><table class="tbl rdtbl"><tr><th>Tín hiệu</th><th>Hiện tại</th><th>7 ngày trước</th><th>30 ngày trước</th></tr>
      ${GEM_SIG.map(([k, , ten], j) => `<tr><td><b>${GEM_MA[k]}</b> <span class="sub">${esc(ten)}</span></td>
        <td style="min-width:110px"><b style="color:${scoreColor(v0[j])}">${rsc(v0[j])}</b>${bar(v0[j])}</td>
        <td>${rsc(v7[j])} ${rN(v0[j]) || rN(v7[j]) ? "" : dlt(v0[j] - v7[j])}</td><td>${rsc(v30[j])} ${rN(v0[j]) || rN(v30[j]) ? "" : dlt(v0[j] - v30[j])}</td></tr>`).join("")}</table></div></section>`;
  const L = listBar(all, "gmQ", "gmFav", "gmR", "Tìm token");
  const [rows, pg, s0] = paged(L.out, "gmP");
  h += `<section class="card">${L.html}
    ${rows.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th></th><th>#</th><th>Token</th><th>Vốn hoá</th><th>Giá</th><th>24H</th>${GEM_SIG.map((g) => `<th>${g[1]}</th>`).join("")}</tr>
      ${rows.map((x, i) => `<tr data-rset="tk" data-rval="${esc(x.sym)}" style="cursor:pointer${x.sym === t.sym ? ";background:#eef3ff" : ""}"><td>${favBtn(x)}</td><td>${x.hang}</td>
        <td>${tkCell(x)}<div class="sub">${esc(x.ten)}</div></td><td>${fUsd(x.mcap)} ${capChip(x)}</td><td>${fPx(x.gia)}</td><td class="${rcls(x.c24)}">${fPct(x.c24)}</td>
        ${GEM_SIG.map(([k]) => scCell(x.diem[k])).join("")}</tr>`).join("")}</table></div>${pg}` : `<p class="empty">Không có token phù hợp</p>`}
    ${info("MEFI = trung bình Bullish, Accumulation, Sustainable và (100 − High Risk) · HOLDER = top 100 ví thường gom hay xả 7 / 30 ngày + Gini · SPOT CEX = khối lượng 7 ngày trên sàn so với chính token 180 ngày · BAND = giá so với Realized Price (cao = rẻ) · STRAT. CAP = Strategic Capital Score: trung bình sức tích luỹ của top 100 ví thường (gom ròng 1D / 7D / 30D) và dòng 30 ngày của ví quỹ / MM có nhãn (nếu có) · phái sinh tính ở phần Perpetual của DSSI · CLUSTER = phần mua trong các cụm ví phối hợp 7 ngày · UNLOCK = ít token sắp mở khoá / phát hành thêm trong 30 ngày thì điểm cao (lịch mở khoá DefiLlama; coin DefiLlama không theo dõi lịch như ETH, XRP thì để “—”, không tự cho 100 vì vẫn có thể phát hành thêm). “—” = token chưa có dữ liệu đó. 7 / 30 ngày trước: CEX, MEFI, BAND tính lại từ nến của đúng ngày đó; các điểm khác lấy từ số đã lưu mỗi ngày (bắt đầu lưu từ 10/12/2026, chưa đủ ngày thì để trống). Bấm một dòng để xem hồ sơ token đó.")}
    ${viCanhBao()}${nguonDong("Binance, CoinGecko, holder on-chain, Hyperliquid, DefiLlama")}</section>`;
  return h;
}

// Gem Radar · token ngoài danh sách theo dõi: chỉ số thị trường trực tiếp, không bịa 7 tín hiệu
function viewGemExt(id) {
  extLoad(id);
  const E = EXT[id], t = E && E.t;
  let h = `<section class="card"><div class="label">Gem Radar</div><div class="sub">Đánh giá từng token qua 7 tín hiệu on-chain và thị trường trên thang điểm 0–100 · cập nhật hằng ngày · ${esc(fDate(RADAR.ngay_nen || RADAR.ngay))}</div>
    <div class="rdpks">${tkPick("tk", "", {ext: true, extTk: t || {sym: id}})}</div>`;
  if (!t) return h + (E && E.err ? `<p class="sub">Không lấy được số của token này: ${esc(E.err)}</p><button class="btn ghost" data-rset="gmExt" data-rval="" style="width:100%">Quay lại danh sách theo dõi</button></section>`
    : `<div class="row" style="justify-content:flex-start;gap:10px;margin-top:10px"><div class="spin"></div><b>Đang lấy số trực tiếp…</b></div></section>`);
  h += `<div class="row" style="margin-top:10px;align-items:center"><div class="rdl">${logo(t.img, t.sym, 40)}<div><b style="font-size:17px">${esc(t.ten)}</b>
      <div class="sub">${esc(t.sym)}${t.hang ? ` · #${t.hang}` : ""} · <b>${fPx(t.gia)}</b> <span class="${rcls(t.c24)}">${fPct(t.c24)}</span></div></div></div></div>
    <div class="grid2" style="margin-top:10px"><div class="tile"><div class="k">VỐN HÓA</div><div class="v">${fUsd(t.mcap)}</div></div>
      <div class="tile"><div class="k">KHỐI LƯỢNG 24 GIỜ</div><div class="v">${fUsd(t.vol)}</div></div>
      <div class="tile"><div class="k">BIẾN ĐỘNG GIÁ 7 NGÀY</div><div class="v ${rcls(t.c7)}">${fPct(t.c7)}</div></div>
      <div class="tile"><div class="k">BIẾN ĐỘNG GIÁ 30 NGÀY</div><div class="v ${rcls(t.c30)}">${fPct(t.c30)}</div></div></div>
    <p class="sub" style="margin:8px 0 0">Nguồn: CoinGecko, lấy trực tiếp lúc ${hhmm(E.luc)}${E.err ? ` · lần lấy lại gần nhất lỗi: ${esc(E.err)}` : ""}</p></section>
  <section class="card"><div class="label">Hồ sơ tín hiệu</div>
    <p class="sub" style="margin:0">${esc(t.sym)} chưa nằm trong danh sách Smart Money theo dõi (top 200 vốn hoá, có cặp USDT trên Binance, không tính stablecoin / coin bọc), nên chưa có 7 tín hiệu. Các điểm cần lịch sử nến ngày và ví on-chain gom trên máy chủ mỗi sáng – app không tự tính thay, cũng không hiện số ước lượng.</p>
    <button class="btn ghost" data-rset="gmExt" data-rval="" style="width:100%;margin-top:10px">Quay lại danh sách theo dõi</button></section>`;
  return h;
}

// ---------- MEFI (màn A1Radar): TOP 24H · bảng BULL / ACCUM / RISK / HEAT / SUST / STATE ----------
const ST8 = ["Early Breakout", "Stealth Accumulation", "Steady Uptrend", "Momentum Expansion", "Neutral", "Overheated", "Bleeding", "Pump & Dump"];
const MF_COL = [["bull", "BULL"], ["acc", "ACCUM"], ["risk", "RISK", 1], ["over", "HEAT", 1], ["sus", "SUST"]];
const stChip = (s) => s ? `<span class="chip ${["Early Breakout", "Stealth Accumulation", "Steady Uptrend", "Momentum Expansion"].includes(s) ? "dm-ok" : ["Bleeding", "Pump & Dump", "Overheated"].includes(s) ? "dm-bad" : ""}">${STATE_ICON[s] || ""} ${esc(s)}</span>` : "–";
function viewMefi() {
  const all = RADAR.tokens.filter((t) => t.mefi && !rN(t.mefi.tong)).sort((a, b) => a.hang - b.hang);
  const top = RADAR.tokens.filter((t) => !rN(t.c24)).sort((a, b) => b.c24 - a.c24).slice(0, 10);
  const L = listBar(all, "mfQ", "mfFav", "mfR");
  const sf = ST8.includes(RD.mfS) ? RD.mfS : "all", dem = {};
  L.out.forEach((t) => { dem[t.state] = (dem[t.state] || 0) + 1; });
  const k = MF_COL.some(([c]) => c === RD.mfK) ? RD.mfK : "hang", inv = (MF_COL.find(([c]) => c === k) || [])[2];
  const rows0 = L.out.filter((t) => sf === "all" || t.state === sf).sort((a, b) => k === "hang" ? a.hang - b.hang
    : inv ? (a.mefi[k] ?? 999) - (b.mefi[k] ?? 999) : (b.mefi[k] ?? -1) - (a.mefi[k] ?? -1));
  const [rows, pg] = paged(rows0, "mfP");
  // so sánh tối đa 4 token (tài liệu A1Radar · MEFI Compare): 5 điểm + radar chồng lớp
  const CMP_K = ["mfC1", "mfC2", "mfC3", "mfC4"], CMP_COL = ["#1f5eff", "#e08a00", "#0a9b6a", "#a855f7"];
  const cmp = CMP_K.map((k) => RADAR.tokens.find((x) => x.sym === RD[k])).filter((x, i, xs) => x && x.mefi && xs.findIndex((y) => y && y.sym === x.sym) === i);
  const MF5 = [["bull", "Bullish"], ["acc", "Accumulation"], ["risk", "High Risk"], ["over", "Overheating"], ["sus", "Sustainable"]];
  const cmpHtml = `<section class="card"><div class="label">So sánh token</div><div class="sub">Chọn 2 đến 4 token để so 5 điểm MEFI cùng lúc</div>
    <div class="rdpks">${CMP_K.map((k, i) => tkPick(k, RD[k] || "", {label: "Token " + (i + 1), none: true})).join("")}</div>
    ${cmp.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th>Điểm</th>${cmp.map((x, i) => `<th style="color:${CMP_COL[i]}">${esc(x.sym)}</th>`).join("")}</tr>
      ${MF5.map(([c, n]) => { const vs = cmp.map((x) => x.mefi[c]).filter((v) => !rN(v)), best = vs.length ? (c === "risk" || c === "over" ? Math.min(...vs) : Math.max(...vs)) : null;
        return `<tr><td><b>${n}</b>${c === "risk" || c === "over" ? ` <span class="sub">↓ thấp = tốt</span>` : ""}</td>${cmp.map((x) => { const v = x.mefi[c];
          return `<td style="min-width:90px"><b>${rN(v) ? "–" : v.toFixed(1)}</b>${!rN(v) && cmp.length > 1 && v === best ? " ★" : ""}${bar(v, scoreColor(c === "risk" || c === "over" ? 100 - v : v))}</td>`; }).join("")}</tr>`; }).join("")}</table></div>
      ${radarN(MF5.map((m) => m[1]), cmp.map((x, i) => ({ten: x.sym, v: MF5.map(([c]) => x.mefi[c]), col: CMP_COL[i], fill: i ? null : "rgba(31,94,255,.12)"})), MF5.map(([c]) => cmp[0].mefi[c]), [2, 3])}
      <p class="sub">Số dưới mỗi cạnh radar là điểm của ${esc(cmp[0].sym)}. ★ = tốt nhất trong các token đang so.</p>` : `<p class="empty">Gõ mã token vào các ô trên để so sánh</p>`}</section>`;
  const th = (c, n, iv) => `<th><button class="rdsort${k === c ? " on" : ""}" data-rset="mfK" data-rval="${k === c ? "hang" : c}" aria-pressed="${k === c}">${n}${iv ? " ↓" : ""}</button></th>`;
  return `<section class="card"><div class="label">MEFI — Momentum Engine Flow Index</div><div class="sub">So sánh điểm dòng tiền, động lượng và dữ liệu on-chain của từng token · cập nhật hằng ngày</div>
    <div class="label" style="margin-top:10px">TOP 24H</div>
    <div class="rdscroll rdstrip">${top.map((t) => `<button class="rdstr" ${hasCT(t.sym) ? `data-rsym="${esc(t.sym)}"` : "disabled"}>${logo(t.img, t.sym, 18)}<b>${esc(t.sym)}</b><span>${fPx(t.gia)}</span><span class="${rcls(t.c24)}">${fPct(t.c24, 1)}</span></button>`).join("")}</div></section>
  ${cmpHtml}
  <section class="card">${L.html}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px"><span class="sub">Trạng thái</span>${pills("mfS", sf, [["all", "Tất cả", L.out.length], ...ST8.map((s) => [s, s, dem[s] || 0])])}</div>
    ${rows.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th></th>${th("hang", "#")}<th>Token</th><th>Vốn hoá</th><th>Giá · 24 giờ</th><th>Khối lượng giao dịch</th>${MF_COL.map(([c, n, iv]) => th(c, n, iv)).join("")}<th>State</th></tr>
      ${rows.map((t) => `<tr${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}"` : ""}><td>${favBtn(t)}</td><td>${t.hang}</td><td>${tkCell(t)}<div class="sub">${esc(t.ten)}</div></td>
        <td>${fUsd(t.mcap)} ${capChip(t)}</td><td>${fPx(t.gia)}<div class="${rcls(t.c24)}">${fPct(t.c24)}</div></td><td>${fUsd(t.vol)}</td>
        ${MF_COL.map(([c, , iv]) => `<td><b style="color:${scoreColor(rN(t.mefi[c]) ? null : iv ? 100 - t.mefi[c] : t.mefi[c])}">${rN(t.mefi[c]) ? "–" : t.mefi[c].toFixed(1)}</b></td>`).join("")}<td>${stChip(t.state)}</td></tr>`).join("")}</table></div>${pg}`
      : `<p class="empty">Không có token phù hợp</p>`}
    <p class="sub">↓ càng thấp càng tốt (RISK, HEAT)</p>
    ${info("BULL (Bullish) = phân vị 180 ngày của % giá 7 ngày, số nến tăng 3 ngày, độ cao trên MA20 · ACCUM (Accumulation) = dòng mua chủ động, số ngày khối lượng đột biến có tiền vào, độ đi ngang · RISK (High Risk) = biến động ATR, số ngày giảm 7 ngày, lượng mở khoá sắp tới · HEAT (Overheating) = RSI, độ giãn so với MA50, % tăng 30 ngày · SUST (Sustainable) = số ngày giá trên MA, dòng tiền bền, MA dốc lên. State = 8 trạng thái thị trường (luật trong docs/CHI_SO_SMART_MONEY.md). Bấm tiêu đề cột để xếp, bấm dòng để mở Token Health Scan.")}
    ${nguonDong("Binance spot (nến ngày, taker buy), CoinGecko, DefiLlama")}</section>`;
}

// ---------- Sector Momentum (màn A1Radar): số token MFI đột biến của từng ngành so với hôm trước ----------
const SM_W = [["0", "1D"], ["1", "7D"], ["2", "30D"], ["3", "90D"]];
const smM = (r) => [r.m1, r.m7, r.m30, r.m90];
function viewSM() {
  const all = RADAR.nganh || [], tab = RD.smT === "token" ? "token" : "nganh", w = SM_W.some(([v]) => v === RD.smW) ? +RD.smW : 0, wl = SM_W[w][1];
  let h = `<section class="card"><div class="row" style="flex-wrap:wrap;gap:8px"><div><div class="label" style="margin:0">Sector Momentum</div><div class="sub">So sánh số lần MFI đột biến giữa các nhóm ngành · cập nhật hằng ngày</div></div>
    ${seg("smT", tab, [["nganh", "Nhóm ngành"], ["token", "Token"]])}</div></section>`;
  if (tab === "token") {
    const rows = RADAR.tokens.filter((t) => (t.mfi_dem || []).length).sort((a, b) => (b.mfi_dem[w] || 0) - (a.mfi_dem[w] || 0) || a.hang - b.hang);
    const L = listBar(rows, "smQ", "smFav", "smR", "Tìm token");
    const [pr, pg] = paged(L.out, "smP");
    return h + `<section class="card">${seg("smW", String(w), SM_W)}${L.html}
      ${pr.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th></th><th>#</th><th>Token</th><th>Vốn hoá</th><th>24H</th><th>1D</th><th>7D</th><th>30D</th><th>90D</th></tr>
        ${pr.map((t) => `<tr${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}" data-rtab="flow"` : ""}><td>${favBtn(t)}</td><td>${t.hang}</td><td>${tkCell(t)}</td><td>${fUsd(t.mcap)} ${capChip(t)}</td><td class="${rcls(t.c24)}">${fPct(t.c24)}</td>
          ${t.mfi_dem.map((x, j) => `<td${j === w ? ' style="font-weight:700"' : ""}>${x ?? "–"}</td>`).join("")}</tr>`).join("")}</table></div>${pg}` : `<p class="empty">Không có token phù hợp</p>`}
      ${info("Số lần MFI (Money Flow Index = khối lượng ÷ vốn hoá) tăng vọt trong 1 / 7 / 30 / 90 ngày qua của từng token. Bấm dòng để xem biểu đồ MFI của token.")}${nguonDong("Binance spot, CoinGecko")}</section>`;
  }
  if (!all.length) return h + `<section class="card"><p class="empty">Chưa có dữ liệu ngành – Smart Money tải ngành từ CoinGecko mỗi sáng</p></section>`;
  const ch = (r) => r.m_hq ? smM(r)[w] - (r.m_hq[w] || 0) : null;
  // biểu đồ: "so" = số token có MFI đột biến (số dưới = đổi so với hôm trước) · "doi" = chỉ phần thay đổi (bỏ ngành đứng yên)
  const bv = RD.smV === "doi" ? "doi" : "so", fCh = (v) => rN(v) ? "" : v > 0 ? "+" + v : v < 0 ? "−" + Math.abs(v) : "±0";
  const co = bv === "doi" ? all.filter((r) => !rN(ch(r)) && ch(r) !== 0).sort((a, b) => Math.abs(ch(b)) - Math.abs(ch(a)) || ch(b) - ch(a) || smM(b)[w] - smM(a)[w]).slice(0, 15)
    : all.filter((r) => smM(r)[w] > 0).sort((a, b) => smM(b)[w] - smM(a)[w] || (ch(b) || 0) - (ch(a) || 0) || b.mcap - a.mcap).slice(0, 15);
  const bars = co.map((r) => ({sym: r.id, lab: r.ten, r}));
  const trong = bv === "doi" ? (all.some((r) => r.m_hq) ? `Khung ${wl}: hôm nay không ngành nào đổi số token đột biến so với hôm trước` : "Cần số của ngày hôm trước để so – biểu đồ có từ lượt chạy ngày mai")
    : `Khung ${wl}: chưa ngành nào có token MFI đột biến`;
  h += `<section class="card"><div class="row" style="flex-wrap:wrap;gap:8px"><div><div class="label" style="margin:0">${bv === "doi" ? "Biến động động lượng nhóm ngành" : "Động lượng nhóm ngành"}</div>
      <div class="sub">${bv === "doi" ? "Top 15 ngành đổi số token đột biến nhiều nhất so với hôm trước" : "Top 15 ngành có nhiều token MFI đột biến nhất · số nhỏ = thay đổi so với hôm trước"} · bấm một cột để mở ngành</div></div>${seg("smW", String(w), SM_W)}</div>
    ${seg("smV", bv, [["so", "Số token đột biến"], ["doi", "Thay đổi so với hôm trước"]])}
    ${bars.length ? topBars(bars, "smSel", (b) => bv === "doi" ? ch(b.r) : smM(b.r)[w], (v) => bv === "doi" ? fCh(v) : String(v), (b) => {
      const r = b.r, toks = RADAR.tokens.filter((t) => r.ds.includes(t.sym) && (t.mfi_dem || [])[w] > 0);
      return `<b>${esc(r.ten)}</b> <span class="sub">Token có MFI đột biến (${wl}) · mới nhất <b>${smM(r)[w]}</b> · hôm trước <b>${r.m_hq ? r.m_hq[w] || 0 : "–"}</b> · thay đổi <b class="${rcls(ch(r))}">${rN(ch(r)) ? "–" : fCh(ch(r))}</b></span>
        ${toks.length ? `<div class="chips">${toks.map((t) => hasCT(t.sym) ? `<button class="chip" data-rpop="${esc(t.sym)}">${esc(t.sym)}</button>` : chipC(t.sym)).join("")}</div>` : ""}`; },
      bv === "so" ? (b) => { const c = ch(b.r); return `<span class="rdtbn ${rN(c) ? "" : c > 0 ? "ok" : c < 0 ? "bad" : ""}">${rN(c) ? "–" : esc(fCh(c))}</span>`; } : null)
      : `<p class="empty">${esc(trong)}</p>`}</section>`;
  const nf = ["all", "he", "nganh"].includes(RD.smN) ? RD.smN : "all", q = (RD.smQ || "").trim().toLowerCase();
  const rows = all.filter((r) => (nf === "all" || (r.nhom || "nganh") === nf) && (!q || r.ten.toLowerCase().includes(q)))
    .sort((a, b) => smM(b)[w] - smM(a)[w] || b.mcap - a.mcap);
  const u24 = (r) => rN(r.c24) || !r.mcap ? null : r.mcap - r.mcap / (1 + r.c24 / 100);
  h += `<section class="card"><div class="row" style="gap:8px;flex-wrap:wrap"><input class="inp" type="search" data-rq="smQ" id="rdSmQ" placeholder="Tìm nhóm ngành..." value="${esc(RD.smQ || "")}" autocomplete="off" style="flex:1;min-width:150px">
      ${seg("smN", nf, [["all", "Tất cả"], ["he", "Hệ sinh thái"], ["nganh", "Khác"]])}</div><div class="sub">Hiển thị ${rows.length} nhóm ngành</div>
    ${rows.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th>Nhóm ngành</th><th>Tổng vốn hoá</th><th>Biến động 24 giờ (USD)</th><th>Biến động 24 giờ (%)</th>${SM_W.map(([v, n]) => `<th${+v === w ? ' class="on"' : ""}>${n}</th>`).join("")}</tr>
      ${rows.map((r) => `<tr data-rset="smSel" data-rval="${esc(r.id)}" style="cursor:pointer"><td><b>${esc(r.ten)}</b><div class="sub">${r.so}${r.so >= 100 ? "+" : ""} token · ${r.so_td} theo dõi</div></td><td>${fUsd(r.mcap)}</td>
        <td>${signed(u24(r), (x) => fUsd(x))}</td><td class="${rcls(r.c24)}">${fPct(r.c24)}</td>${smM(r).map((x, j) => `<td${j === w ? ' style="font-weight:700"' : ""}>${x}</td>`).join("")}</tr>`).join("")}</table></div>` : `<p class="empty">Không có nhóm ngành phù hợp</p>`}
    ${info("Mỗi cột = số token trong ngành có ít nhất 1 lần MFI (khối lượng ÷ vốn hoá) tăng vọt trong khung đó. Biểu đồ trên: số hôm nay trừ số hôm trước (đã lưu mỗi ngày). Khác A1Radar: chỉ đếm các token Smart Money đang theo dõi (cột “theo dõi”), không phải mọi token của ngành; số token ngành tối đa 100 (CoinGecko, “100+”). Vốn hoá và % 24 giờ tính trên 100 coin lớn nhất của ngành.")}
    ${nguonDong("CoinGecko (ngành), Binance spot (MFI)")}</section>`;
  return h;
}

// ---------- Narrative Heat Radar (màn A1Radar): nhiệt 0–100 từng ngành · trạng thái token ----------
const nhLab = (v) => rN(v) ? "–" : v < 20 ? "Lạnh" : v < 35 ? "Nguội" : v < 50 ? "Đang ấm lên" : v < 65 ? "Nóng" : "Quá nóng";
const nhCol = (v) => rN(v) ? "#c3ccd6" : v < 20 ? "#3b82f6" : v < 35 ? "#06b6d4" : v < 50 ? "#16a34a" : v < 65 ? "#e08a00" : "#dc2626";
const f1s = (x) => rN(x) ? "–" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(1);
function nhGauge(v) {
  const a = Math.PI * (1 - Math.max(0, Math.min(100, v || 0)) / 100), x = 100 + 80 * Math.cos(a), y = 100 - 80 * Math.sin(a);
  return `<svg viewBox="0 0 200 112" class="rdsvg" style="max-width:240px;display:block;margin:0 auto" role="img" aria-label="Nhiệt ${rN(v) ? "–" : v.toFixed(1)}/100">
    <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#e3e8ee" stroke-width="14" stroke-linecap="round"/>
    ${rN(v) ? "" : `<path d="M20 100 A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${nhCol(v)}" stroke-width="14" stroke-linecap="round"/>`}
    <text x="100" y="92" text-anchor="middle" style="font-size:30px;font-weight:800">${rN(v) ? "–" : Math.round(v)}<tspan style="font-size:13px;font-weight:600;fill:#8a97a6">/100</tspan></text></svg>`;
}
function sparkSm(vals, col) {           // đường nhỏ trong ô bảng (80 × 24)
  const v = vals.filter((x) => !rN(x)), lo = Math.min(...v), hi = Math.max(...v), n = vals.length;
  const pts = vals.map((x, i) => rN(x) ? null : `${(i / (n - 1) * 80).toFixed(1)},${(2 + (1 - (x - lo) / ((hi - lo) || 1)) * 20).toFixed(1)}`).filter(Boolean);
  return `<svg viewBox="0 0 80 24" width="80" height="24" style="vertical-align:middle" aria-hidden="true"><polyline points="${pts.join(" ")}" fill="none" stroke="${col}" stroke-width="1.6"/></svg>`;
}
function viewNH() {
  const all = (RADAR.nganh || []).filter((r) => r.nh && !rN(r.nh.v) && r.nh.n >= 3);   // 1–2 coin không đại diện cả ngành
  if (!all.length) return `<section class="card"><div class="label">Narrative Heat Radar</div><p class="empty">Chưa có dữ liệu nhiệt ngành – có sau lượt Smart Money kế tiếp</p></section>`;
  const tb = all.reduce((a, r) => a + r.nh.v, 0) / all.length;
  const f = ["all", "20", "50", "100"].includes(RD.nhF) ? RD.nhF : "100", q = (RD.nhQ || "").trim().toLowerCase();
  const rows = all.filter((r) => (f === "all" || r.so >= +f) && (!q || r.ten.toLowerCase().includes(q))).sort((a, b) => b.so - a.so || b.nh.v - a.nh.v);
  const r = all.find((x) => x.id === RD.nhSel) || rows[0] || all[0], N = r.nh;
  const toks = RADAR.tokens.filter((t) => r.ds.includes(t.sym)), dem = {};
  toks.forEach((t) => { dem[t.state] = (dem[t.state] || 0) + 1; });
  const most = ST8.filter((s) => s !== "Neutral" && dem[s]).sort((a, b) => dem[b] - dem[a])[0];
  const hang = all.slice().sort((a, b) => b.so - a.so || b.nh.v - a.nh.v).indexOf(r) + 1;
  const truoc = (k) => rN(N[k]) ? null : N.v - N[k];
  const trend = (x) => { const p = (x.nh.ls || []).map((y) => y[1]); if (!rN(x.nh["30d"]) && p.length < 30) p.unshift(x.nh.v - x.nh["30d"]); return p; };
  let h = `<section class="card"><div class="row"><div><div class="label" style="margin:0">Narrative Heat Radar</div><div class="sub">Theo dõi mức độ sôi động của từng nhóm ngành qua điểm nhiệt 0–100 và trạng thái MEFI · cập nhật hằng ngày</div></div>
      <div style="text-align:right"><div class="sub">Nhiệt TB</div><b style="font-size:20px">${tb.toFixed(1)}</b></div></div></section>
  <section class="card"><div class="sub">NARRATIVE · HẠNG ${hang}</div><div style="font-size:18px"><b>${esc(r.ten)}</b></div>
    <div class="sub">${r.so}${r.so >= 100 ? "+" : ""} token · ${N.n} token theo dõi · ${esc(nhLab(N.v))}</div>
    <button class="chip" data-rsm="${esc(r.id)}" style="margin-top:6px">Xem chi tiết nhóm ngành ›</button>
    <div class="row" style="margin-top:10px"><span class="label" style="margin:0">Nhiệt nhóm ngành</span><span class="chip" style="color:${nhCol(N.v)}">${esc(nhLab(N.v))}</span></div>
    ${nhGauge(N.v)}<div class="sub" style="text-align:center">${rN(N["1d"]) ? "Chưa có số hôm qua" : `Nhiệt ${N["1d"] >= 0 ? "tăng" : "giảm"} <b class="${rcls(N["1d"])}">${f1s(N["1d"])}</b> so với hôm qua`}</div>
    <div class="grid2" style="margin-top:8px"><div class="tile"><div class="k">7 ngày trước</div><div class="v">${rN(truoc("7d")) ? "–" : Math.round(truoc("7d"))} <span class="${rcls(N["7d"])}" style="font-size:13px">${f1s(N["7d"])}</span></div></div>
      <div class="tile"><div class="k">30 ngày trước</div><div class="v">${rN(truoc("30d")) ? "–" : Math.round(truoc("30d"))} <span class="${rcls(N["30d"])}" style="font-size:13px">${f1s(N["30d"])}</span></div></div></div>
    <div class="row" style="margin-top:12px"><span class="label" style="margin:0">Trạng thái token</span><span class="sub">Nhiều nhất (trừ Neutral): <b>${esc(most || "–")}</b></span></div>
    <div class="grid2">${ST8.map((s) => `<div class="tile"><div class="k">${STATE_ICON[s] || ""} ${esc(s)}</div><div class="v">${dem[s] || 0} <span class="sub">${toks.length ? Math.round(100 * (dem[s] || 0) / toks.length) : 0}%</span></div></div>`).join("")}</div></section>
  <section class="card"><div class="row" style="gap:8px;flex-wrap:wrap"><input class="inp" type="search" data-rq="nhQ" id="rdNhQ" placeholder="Tìm nhóm ngành" value="${esc(RD.nhQ || "")}" autocomplete="off" style="flex:1;min-width:150px">
      <span class="sub">Bộ lọc · Narrative</span>${seg("nhF", f, [["all", "Tất cả"], ["20", "≥ 20"], ["50", "≥ 50"], ["100", "≥ 100"]])}</div>
    <div class="sub">${rows.length} / ${all.length} nhóm ngành</div>
    ${rows.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Nhóm ngành</th><th>Nhiệt</th><th>1D</th><th>7D</th><th>30D</th><th>Token ↓</th><th>Xu hướng 30D</th></tr>
      ${rows.map((x, i) => { const tr = trend(x);
        return `<tr data-rset="nhSel" data-rval="${esc(x.id)}" style="cursor:pointer${x === r ? ";background:#eef3ff" : ""}"><td>${i + 1}</td><td><b>${esc(x.ten)}</b><div class="sub">${esc(nhLab(x.nh.v))}</div></td>
          <td style="min-width:90px"><b>${x.nh.v.toFixed(1)}</b>${bar(x.nh.v, nhCol(x.nh.v))}</td><td class="${rcls(x.nh["1d"])}">${f1s(x.nh["1d"])}</td><td class="${rcls(x.nh["7d"])}">${f1s(x.nh["7d"])}</td>
          <td class="${rcls(x.nh["30d"])}">${f1s(x.nh["30d"])}</td><td>${x.so}${x.so >= 100 ? "+" : ""}</td>
          <td style="min-width:120px">${tr.length >= 2 ? `${sparkSm(tr, nhCol(x.nh.v))} <span class="sub">${tr[0].toFixed(1)} → ${x.nh.v.toFixed(1)}</span>` : "–"}</td></tr>`; }).join("")}</table></div>`
      : `<p class="empty">Không có nhóm ngành phù hợp</p>`}
    <p class="sub">Bấm vào một nhóm ngành để xem chi tiết</p>
    ${info("Nhiệt ngành = trung bình điểm HEAT (Overheating của MEFI: RSI, độ giãn so với MA50, % tăng 30 ngày) của các token trong ngành mà Smart Money theo dõi. 1D / 7D / 30D = nhiệt hôm nay trừ nhiệt khi đó, tính từ điểm HEAT của chính các token vào ngày đó. Xu hướng 30D: số đã lưu mỗi ngày (bắt đầu 10/12/2026) và điểm 30 ngày trước. Mức: dưới 20 Lạnh · 20–35 Nguội · 35–50 Đang ấm lên · 50–65 Nóng · từ 65 Quá nóng (QBK tự đặt, A1Radar không công bố). Trạng thái token = 8 trạng thái MEFI của các token theo dõi trong ngành.")}
    ${nguonDong("CoinGecko (ngành), Binance spot (điểm MEFI)")}</section>`;
  return h;
}

// ---------- Smart Positioning Radar (màn A1Radar, theo token): vị thế người nắm giữ · giá và các dải giá on-chain ----------
function spPos(t, D) {
  const G = (D.gv_tuoi || []).filter((g) => !rN(g.vwap)), L = (D.bands || {}).muc || {}, p = t.gia, R = L.realized;
  const v = RD.spV === "von" ? "von" : "tuoi", lo = G.filter((g) => p < g.vwap), lai = G.filter((g) => p >= g.vwap);
  let h = `<section class="card"><div class="label">01 · Vị thế người nắm giữ</div><div class="sub">So sánh giá vốn trung bình với giá hiện tại theo từng nhóm thời gian nắm giữ</div>
    ${seg("spV", v, [["tuoi", "Theo thời gian nắm giữ"], ["von", "Theo giá vốn"]])}
    <div class="label" style="margin-top:10px">Tóm tắt</div>
    ${R ? `<div class="gom">Giá đang <b class="${p >= R ? "ok" : "bad"}">${p >= R ? "cao" : "thấp"} hơn ${Math.abs((p / R - 1) * 100).toFixed(1)}%</b> so với giá vốn trung bình của toàn bộ người nắm giữ (Realized Price)</div>
      <div class="grid2"><div class="tile"><div class="k">Giá vốn trung bình của người nắm giữ</div><div class="v">${fPx(R)}</div></div><div class="tile"><div class="k">Giá hiện tại</div><div class="v">${fPx(p)}</div></div></div>` : `<p class="sub">Chưa có Realized Price</p>`}`;
  if (G.length) h += `<div class="label" style="margin-top:10px">Nhóm nào đang có lãi?</div>
    <div class="sub"><b>${lo.length}/${G.length}</b> nhóm người nắm giữ có giá vốn trung bình cao hơn giá hiện tại</div>
    <div class="grid2" style="margin-top:6px"><div><div class="khoi bad">Đang lỗ</div><div class="chips">${lo.map((g) => chipC(g.k, "dm-bad")).join("") || "–"}</div></div>
      <div><div class="khoi ok">Đang có lãi</div><div class="chips">${lai.map((g) => chipC(g.k, "dm-ok")).join("") || "–"}</div></div></div>`;
  if (v === "von" && R) {
    const lv = BAND_LV.map(([k, n, col]) => [n, L[k], col]).filter((x) => x[1]), vals = [...lv.map((x) => x[1]), p], mn = Math.min(...vals), mx = Math.max(...vals);
    const x = (z) => 4 + (z - mn) / ((mx - mn) || 1) * 92;
    h += `<div class="label" style="margin-top:12px">Các dải giá on-chain</div>
      <div class="rdgv rdgvh"><span></span><span class="rdgvt">${lv.map(([n, z, col]) => `<u style="left:${x(z)}%;background:${col}" title="${esc(n)}"></u>`).join("")}<i style="left:${x(p)}%"></i></span><span></span></div>
      <table class="tbl rdtbl"><tr><th>Dải giá</th><th>Giá</th><th>So với giá hiện tại</th></tr>${lv.map(([n, z, col]) => { const d = (p / z - 1) * 100;
        return `<tr><td><i class="dot" style="background:${col}"></i> <b>${esc(n)} Price</b></td><td>${fPx(z)}</td><td class="${rcls(d)}">giá ${d >= 0 ? "cao hơn +" : "thấp hơn "}${d.toFixed(1)}%</td></tr>`; }).join("")}</table>`;
  }
  h += `</section>`;
  if (v === "tuoi") h += gvCard(t, D);
  return h;
}
function viewSP() {
  const S = tkSel(true);
  return tkPage("Smart Positioning Radar", `So sánh giá của ${esc(S.sym || "token")} với giá vốn theo thời gian nắm giữ và các dải giá on-chain · cập nhật hằng ngày`,
    (t, D) => spPos(t, D) + `<div class="label" style="margin:14px 2px 6px">02 · Giá và các dải giá on-chain</div>` + (bandCard(t, D) || `<section class="card"><p class="empty">Token chưa có dải giá</p></section>`));
}

// ---------- Token Health Scan (màn A1Radar): chọn token -> trang tổng hợp ----------
function viewTH() {
  const S = tkSel(true);
  if (!S.sym) return `<section class="card"><div class="label">Token Health Scan</div><p class="empty">Chưa có token đủ dữ liệu</p></section>`;
  return `<section class="card"><div class="label">Token Health Scan</div><div class="sub">Tổng hợp các mục phân tích về giá, dòng tiền và người nắm giữ token · cập nhật hằng ngày</div>${S.html}</section>`
    + (ctOf(S.sym) ? viewToken(S.sym, true) : ctWait());
}

// DSSI (tài liệu A1Radar): Top Holders 0–40 + Strategic Capital 0–40 + Perpetual 0–20 · 4 vùng điểm · xu hướng 7 ngày
const DSSI_VUNG = [["Quá nóng", "85–100", "#8b5cf6", "Tích luỹ rất mạnh – quá nóng, cẩn trọng"], ["Mạnh", "70–84", "#16a34a", "Tích luỹ mạnh – vùng tốt"],
                   ["Trung bình", "45–69", "#e0a526", "Tích luỹ trung bình – theo dõi"], ["Yếu", "0–44", "#dc2626", "Tích luỹ yếu"]];
const dsCol = (vung) => (DSSI_VUNG.find(([n]) => n === vung) || [0, 0, "#94a3b8"])[2];
const dsN = (x) => rN(x) ? "–" : Number(x).toFixed(1);
function viewDSSI() {
  const all = RADAR.tokens.filter((t) => t.dssi && !rN(t.dssi.th)).sort((a, b) => b.dssi.v - a.dssi.v);
  const f = DSSI_VUNG.some(([n]) => n === RD.dsF) ? RD.dsF : "all", q = (RD.dsQ || "").trim().toUpperCase();
  const rows = all.filter((t) => (f === "all" || t.dssi.vung === f) && (!q || t.sym.includes(q)));
  const dem = {}; all.forEach((t) => { dem[t.dssi.vung] = (dem[t.dssi.vung] || 0) + 1; });
  const thieu = RADAR.tokens.filter((t) => t.holder && !(t.dssi && !rN(t.dssi.th))).length;
  const tb = all.reduce((a, t) => a + t.dssi.v, 0) / (all.length || 1), cao = all.filter((t) => t.dssi.v >= 70).length;
  const vu = (t) => `<span class="chip" style="border-color:${dsCol(t.dssi.vung)};color:${dsCol(t.dssi.vung)}">${esc(t.dssi.vung)}</span>`;
  const phan = (v, max, col) => rN(v) ? `<span class="sub">–</span>` : `<span class="rdpct"><span class="rdbar"><i style="width:${(100 * v / max).toFixed(1)}%;background:${col}"></i></span>${dsN(v)}</span>`;
  const xh = (t) => { const ls = (t.dssi.ls || []).filter((x) => !rN(x));
    return ls.length >= 2 ? sparkSm(t.dssi.ls, ls[ls.length - 1] >= ls[0] ? "#16a34a" : "#dc2626") : `<span class="sub">đang gom</span>`; };
  const phanTach = (t) => `Top Holders <b>${dsN(t.dssi.th)}</b>/40 · Strategic Capital <b>${dsN(t.dssi.sc)}</b>/40 · Perpetual <b>${t.dssi.quy_doi ? "–" : dsN(t.dssi.pp)}</b>/20${t.dssi.quy_doi ? " (không có phái sinh: quy thang 80 → 100)" : ""}`;
  if (!all.length) return `<section class="card"><div class="label">Daily Signal Strength Index</div><p class="empty">${RADAR.tokens.some((t) => t.dssi) ? "Đang chờ lượt tính mới theo công thức tài liệu A1Radar (Top Holders + Strategic Capital + Perpetual) – bấm ⟳ sau lượt chạy kế tiếp." : "Chưa token nào đủ dữ liệu holder (cần ≥ 30 ngày ảnh chụp)."}</p></section>`;
  return `<section class="card"><div class="label">Tổng quan chỉ số</div><div class="grid2 kpi">
      <div class="tile"><div class="k">DSSI trung bình</div><div class="v" style="color:${dsCol(DSSI_VUNG.find(([, r]) => tb >= +r.split("–")[0])[0])}">${tb.toFixed(1)}</div><div class="k">các token đang theo dõi</div></div>
      <div class="tile"><div class="k">Số token chấm điểm</div><div class="v">${all.length}</div><div class="k">đủ dữ liệu holder</div></div>
      <div class="tile"><div class="k">Token DSSI ≥ 70</div><div class="v">${cao}</div><div class="k">tích luỹ mạnh trở lên</div></div>
      <div class="tile"><div class="k">Cập nhật</div><div class="v">${esc(fDate(RADAR.ngay_nen || RADAR.ngay))}</div><div class="k">mỗi ngày</div></div></div></section>
  <section class="card"><div class="label">Top token theo DSSI</div><div class="sub">#1–${Math.min(15, all.length)} / ${all.length} token · bấm cột để xem thành phần</div>
    ${topBars(all.slice(0, 15), "dsSel", (t) => t.dssi.v, (v) => v.toFixed(1), (t) => `<b>${esc(t.sym)}</b> <b>${t.dssi.v.toFixed(1)}</b> ${vu(t)}<div class="sub">${phanTach(t)}</div>`)}
    <div class="label" style="margin-top:12px">Phân vùng DSSI</div>
    <div class="grid2">${DSSI_VUNG.slice().reverse().map(([n, r, c, y]) => `<div class="tile" style="border-left:3px solid ${c}"><div class="v" style="color:${c}">${r}</div><div class="k">${esc(y)}</div></div>`).join("")}</div>
    <div class="sub" style="margin-top:6px">Mẹo (tài liệu A1Radar): ưu tiên theo dõi token DSSI ≥ 60; DSSI ≥ 85 là tích luỹ quá nóng, cần cẩn trọng.</div></section>
  <section class="card"><div class="label">3 nhóm yếu tố cấu thành DSSI</div>
    <div class="tile" style="border-left:3px solid #16a34a;margin-bottom:8px"><b>Top nắm giữ token · 0–40 điểm</b><div class="k">Top 100 ví thường (bỏ ví sàn / hợp đồng) gom hay xả 7 và 30 ngày so với lượng đang giữ, cộng xu hướng Gini 7 ngày. = HLD × 0,4</div></div>
    <div class="tile" style="border-left:3px solid #1f5eff;margin-bottom:8px"><b>Strategic Capital · 0–40 điểm</b><div class="k">Sức tích luỹ của nhóm ví lớn giữ dài hạn (khối lượng gom ròng 1D / 7D / 30D) và dòng 30 ngày của ví quỹ / MM có nhãn. = ELITE × 0,4</div></div>
    <div class="tile" style="border-left:3px solid #8b5cf6"><b>Perpetual · 0–20 điểm</b><div class="k">Dòng tiền taker futures 7 ngày · tỷ lệ Long / Short (cá voi Hyperliquid, không có thì top trader Binance) · Open Interest 7 ngày đi cùng giá và funding Hyperliquid. = 20 × trung bình các ý có số</div></div></section>
  <section class="card"><div class="label">Chi tiết token</div><input class="inp" type="search" data-rq="dsQ" id="rdDsQ" placeholder="Tìm token" value="${esc(RD.dsQ || "")}" autocomplete="off">
    ${pills("dsF", f, [["all", "Tất cả", all.length], ...DSSI_VUNG.map(([n, r]) => [n, `${n} ${r}`, dem[n] || 0])])}
    ${rows.length ? `<div class="scrollx"><table class="tbl rdtbl"><tr><th>#</th><th>Token</th><th>DSSI</th><th>Top Holders (0–40)</th><th>Strategic Capital (0–40)</th><th>Perpetual (0–20)</th><th>Xu hướng 7D</th></tr>
      ${rows.map((t, i) => `<tr${hasCT(t.sym) ? ` data-rsym="${esc(t.sym)}" data-rtab="holder"` : ""}><td>${i + 1}</td><td>${tkCell(t)}<div class="sub">${fUsd(t.mcap)}</div></td>
        <td><b style="color:${dsCol(t.dssi.vung)}">${t.dssi.v.toFixed(1)}</b><div>${vu(t)}</div></td><td>${phan(t.dssi.th, 40, "#16a34a")}</td><td>${phan(t.dssi.sc, 40, "#1f5eff")}</td>
        <td>${t.dssi.quy_doi ? `<span class="sub">không có phái sinh</span>` : phan(t.dssi.pp, 20, "#8b5cf6")}</td><td>${xh(t)}</td></tr>`).join("")}</table></div>`
      : `<p class="empty">Không có token phù hợp</p>`}
    ${thieu ? `<p class="sub">${thieu} token có holder nhưng chưa đủ lịch sử (cần ≥ 30 ngày) – chưa chấm.</p>` : ""}
    ${info("DSSI 0–100 theo tài liệu A1Radar = Top Holders (0–40) + Strategic Capital (0–40) + Perpetual (0–20). Token không có hợp đồng phái sinh: (Top Holders + Strategic Capital) quy từ thang 80 về thang 100. Vùng: 0–44 Tích luỹ yếu · 45–69 Trung bình · 70–84 Mạnh · 85–100 Rất mạnh (quá nóng). Xu hướng 7D: điểm DSSI lưu mỗi ngày (bắt đầu 11/12/2026). DSSI chỉ phản ánh khả năng tích luỹ, không phải tín hiệu mua bán. Lưu ý: nhóm Strategic Capital của A1Radar là danh sách ví riêng không công bố, nên điểm không trùng A1Radar.")}
    ${viCanhBao()}${nguonDong("holder on-chain (Etherscan / Blockscout, Binplorer, Tronscan, Helius), Binance futures, Hyperliquid")}</section>`;
}

// trang coin: dòng lệnh ròng mỗi ngày (cột) + giá
function netChart(t, D) {
  const C = D.chuoi || {}, n0 = (C.n || []).length;
  if (!n0) return "";
  const R = Math.min(RD.flowR, n0), s = n0 - R, d = C.d.slice(s), v = C.n.slice(s), c = C.c.slice(s);
  const W = 600, H = 200, mid = 130, bh = 60, n = d.length, bw = W / n, mx = Math.max(...v.filter((x) => !rN(x)).map(Math.abs), 1);
  const cv = c.filter((x) => !rN(x)), lo = Math.min(...cv), hi = Math.max(...cv), py = (x) => 8 + (1 - (x - lo) / ((hi - lo) || 1)) * 60;
  let svg = `<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--line)"/>`;
  v.forEach((x, i) => { if (rN(x)) return; const hh = Math.abs(x) / mx * bh;
    svg += `<rect x="${(i * bw + bw * 0.15).toFixed(1)}" y="${(x >= 0 ? mid - hh : mid).toFixed(1)}" width="${Math.max(bw * 0.7, 1).toFixed(1)}" height="${Math.max(hh, 0.5).toFixed(1)}" fill="${x >= 0 ? "#16a34a" : "#dc2626"}"/>`; });
  svg += `<path d="${pathOf(c, (i) => i * bw + bw / 2, py)}" fill="none" stroke="#eab308" stroke-width="1.8"/>`;   // tài liệu A1Radar: đường giá màu vàng
  d.forEach((dd, i) => { svg += `<rect x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" fill="transparent" data-tip="${esc(fDate(dd))} · ròng ${esc(rN(v[i]) ? "–" : (v[i] >= 0 ? "+" : "−") + fUsd(Math.abs(v[i])))} · giá ${esc(fPx(c[i]))}"/>`; });
  const sum = v.reduce((a, x) => a + (x || 0), 0);
  return `<section class="card"><div class="row"><div class="label" style="margin:0">Dòng lệnh ròng mỗi ngày</div><span class="sub">${R} ngày: ${signed(sum, fUsd)}</span></div>
    ${seg("flowR", RD.flowR, [[30, "30D"], [90, "90D"], [180, "180D"]])}
    ${chartWrap(`<svg viewBox="0 0 ${W} ${H + 14}" class="rdsvg" role="img" aria-label="Dòng lệnh ròng ${esc(t.sym)}">${svg}<line class="rdx" x1="0" x2="0" y1="0" y2="${H}" stroke="#0d1b2a" stroke-dasharray="3 3" visibility="hidden"/>
      <text x="2" y="${H + 12}" class="rdax">${esc(fDate(d[0]).slice(0, 5))}</text><text x="${W - 2}" y="${H + 12}" class="rdax" text-anchor="end">${esc(fDate(d[n - 1]).slice(0, 5))}</text></svg>`)}
    <div class="legend"><span><i class="dot" style="background:#16a34a"></i>Mua ròng (dòng tiền dương)</span><span><i class="dot" style="background:#dc2626"></i>Bán ròng (dòng tiền âm)</span><span><i class="dot" style="background:#eab308"></i>Giá</span></div>
    ${info("Cột = khối lượng mua chủ động (Buy Market) − bán chủ động (Sell Market) trong ngày trên Binance spot, tính bằng USD: xanh lá = mua ròng, đỏ = bán ròng. Đường vàng: giá đóng cửa. Chạm vào cột để xem số.")}${nguonDong("Binance spot")}</section>`;
}
// trang coin: đường MEFI + giá
function mefiChart(t, D) {
  const C = D.chuoi || {}, ml = C.ml || [];
  if (ml.filter((x) => !rN(x)).length < 10) return "";
  const W = 600, H = 170, n = ml.length, bw = W / n, mv = ml.filter((x) => !rN(x)), lo = Math.min(...mv), hi = Math.max(...mv);
  const cv = C.c.filter((x) => !rN(x)), clo = Math.min(...cv), chi = Math.max(...cv);
  const px = (i) => i * bw + bw / 2, py = (x) => 8 + (1 - (x - lo) / ((hi - lo) || 1)) * (H - 16), pc = (x) => 8 + (1 - (x - clo) / ((chi - clo) || 1)) * (H - 16);
  let svg = `<path d="${pathOf(C.c, px, pc)}" fill="none" stroke="#c3ccd6" stroke-width="1.4"/><path d="${pathOf(ml, px, py)}" fill="none" stroke="#1f5eff" stroke-width="2.2"/>`;
  C.d.forEach((dd, i) => { svg += `<rect x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" fill="transparent" data-tip="${esc(dd)} · MEFI ${rN(ml[i]) ? "–" : ml[i].toFixed(2)} · giá ${esc(fPx(C.c[i]))}"/>`; });
  const M = t.mline || {};
  return `<section class="card"><div class="row"><div class="label" style="margin:0">Đường MEFI · 180 ngày</div>${M.tt ? chipC(M.tt + (M.chuyen ? " ↺" : ""), MEFI_CLS[M.tt]) : ""}</div>
    ${chartWrap(`<svg viewBox="0 0 ${W} ${H + 14}" class="rdsvg" role="img" aria-label="Đường MEFI ${esc(t.sym)}">${svg}<line class="rdx" x1="0" x2="0" y1="0" y2="${H}" stroke="#0d1b2a" stroke-dasharray="3 3" visibility="hidden"/>
      <text x="2" y="${H + 12}" class="rdax">${esc(C.d[0].slice(5))}</text><text x="${W - 2}" y="${H + 12}" class="rdax" text-anchor="end">${esc(C.d[n - 1].slice(5))}</text></svg>`)}
    <div class="legend"><span><i class="dot" style="background:#1f5eff"></i>MEFI (ngày khối lượng)</span><span><i class="dot" style="background:#c3ccd6"></i>Giá</span></div>
    ${!rN(M.diem) ? `<div class="grid2"><div class="tile"><div class="k">Điểm dòng MEFI</div><div class="v" style="color:${scoreColor(M.diem)}">${rsc(M.diem)}</div></div><div class="tile"><div class="k">Dốc 14 ngày</div><div class="v ${rcls(M.doc)}">${M.doc > 0 ? "+" : ""}${M.doc.toFixed(2)} ngày KL</div></div></div>` : ""}
    ${info("Đường dốc lên = tiền mua chủ động ròng đang vào; giá còn tăng mà đường cong xuống = có thể đang phân phối. Đơn vị: số ngày khối lượng TB 30 ngày.")}</section>`;
}

// ---------- trang chi tiết token ----------
function viewToken(sym, trongTrang) {
  const t = RADAR.tokens.find((x) => x.sym === sym), D = RADAR.chi_tiet[sym];
  if (!t || !D) return `<p class="empty">Không có dữ liệu ${esc(sym)}</p>`;
  let h = trongTrang ? "" : backBtn() + tkFind();
  h += `<section class="card"><div class="row" style="align-items:flex-start"><div class="rdl">${logo(t.img, t.sym, 44)}<div><div style="font-size:18px"><b>${esc(t.ten)}</b></div>
      <div class="sub">${esc(t.sym)} · ${capChip(t)} · hạng #${t.hang}</div></div></div>${favBtn(t)}</div>
    <div class="grid2" style="margin-top:12px"><div class="tile"><div class="k">GIÁ</div><div class="v">${fPx(t.gia)}</div></div>
      <div class="tile"><div class="k">24H</div><div class="v ${rcls(t.c24)}">${fPct(t.c24)}</div><div class="k">7 ngày <span class="${rcls(t.c7)}">${fPct(t.c7, 1)}</span> · 30 ngày <span class="${rcls(t.c30)}">${fPct(t.c30, 1)}</span></div></div></div></section>`;
  // số cơ bản còn lại: đầu tab Tổng quan (19/12/2026: đầu trang chỉ còn tên · giá để Tóm tắt nhanh hiện ngay màn đầu)
  let tong = `<section class="card"><div class="label">Thông tin cơ bản</div><div class="grid2">
      <div class="tile"><div class="k">VỐN HÓA</div><div class="v">${fUsd(t.mcap)}</div></div><div class="tile"><div class="k">KHỐI LƯỢNG 24 GIỜ</div><div class="v">${fUsd(t.vol)}</div></div>
      <div class="tile"><div class="k">FDV</div><div class="v">${rN(t.fdv_mc) || !t.mcap ? "–" : fUsd(t.mcap * t.fdv_mc)}</div></div><div class="tile"><div class="k">THỨ HẠNG</div><div class="v">#${t.hang}</div></div>
      <div class="tile"><div class="k">Money Flow Index (KL / vốn hoá)</div><div class="v">${rN(t.mfi) ? "–" : t.mfi.toFixed(3)}</div></div>
      <div class="tile"><div class="k">⚡ MFI tăng vọt 1D · 7D · 30D · 90D</div><div class="v">${(t.mfi_dem || []).join(" · ")}</div></div>${giniTiles(D)}</div>
    ${t.mefi ? `<div class="row" style="margin-top:10px;flex-wrap:wrap;gap:6px"><span class="label" style="margin:0">A1 RADAR</span>${stChip(t.state)}
      ${[["bull", "BULL"], ["acc", "ACC"], ["sus", "SUST"], ["over", "HEAT", 1], ["risk", "RISK", 1]].map(([k, n, iv]) => `<span class="chip"><span class="sub">${n}</span> <b style="color:${scoreColor(rN(t.mefi[k]) ? null : iv ? 100 - t.mefi[k] : t.mefi[k])}">${rsc(t.mefi[k])}</b></span>`).join("")}</div>` : ""}
    ${D.nganh && D.nganh.length ? `<div class="chips">${(RD.more ? D.nganh : D.nganh.slice(0, 8)).map((x) => `<span class="chip">${esc(x)}</span>`).join("")}${D.nganh.length > 8 ? `<button class="chip" data-rmore="1">${RD.more ? "Thu gọn" : "+" + (D.nganh.length - 8) + " ngành"}</button>` : ""}</div>` : ""}</section>`;
  tong += gvCard(t, D) + beCard(t, D);
  // điểm GEM
  tong += `<section class="card"><div class="row"><div class="label" style="margin:0">Điểm GEM · ${gemN(t)}/7 có số</div><div><span class="sub">GEM</span> <b style="font-size:22px;color:${scoreColor(t.diem.GEM)}">${rsc(t.diem.GEM)}</b></div></div>
    ${["CEX", "HLD", "MEFI", "BAND", "CLUS", "UNLK", "ELITE"].map((k) => `<div class="rdsc"><div class="row"><b>${k}</b><b style="color:${scoreColor(t.diem[k])}">${rsc(t.diem[k])}${k === "HLD" && !rN(t.diem.HLD_7d) ? `<span class="sub"> · 7 ngày trước ${rsc(t.diem.HLD_7d)}</span>` : ""}</b></div>${bar(t.diem[k])}<div class="sub">${SCORE_INFO[k]}</div></div>`).join("")}
    ${info("Ô trống (–) = chưa có dữ liệu hoặc không đủ ví để chấm (HLD, CLUS, ELITE); GEM là trung bình các điểm có số.")}</section>`;
  // MEFI
  const M = t.mefi || {};
  const five = [["bull", "BULL", "Bullish", "Lực mua & động lượng tăng giá ngắn hạn", "#0a9b6a"], ["acc", "ACC", "Accumulation", "Tiền vào đều, đi ngang tích luỹ", "#1f8fd6"],
    ["risk", "RISK", "High Risk", "Biến động, áp lực bán & mở khoá", "#e08a00"], ["over", "HEAT", "Overheating", "Quá mua, FOMO & nguy cơ điều chỉnh", "#e0533d"],
    ["sus", "SUST", "Sustainable", "Sức bền của xu hướng tăng dài hạn", "#5b5bd6"]];
  tong += `<section class="card"><div class="row"><div class="label" style="margin:0">A1 Radar scores (MEFI)</div><span class="sub">MEFI ${rsc(M.tong)}</span></div>
    ${pentagon(five.map((f) => M[f[0]]), five.map((f) => rN(M[f[0]]) || rN(M[f[0] + "_1d"]) ? null : M[f[0]] - M[f[0] + "_1d"]), five.map((f) => f[1]))}
    ${five.map(([k, s, n, d, col]) => { const dv = M[k + "_1d"]; return `<div class="rdsc"><div class="row"><span><b style="color:${col}">${n.toUpperCase()}</b><span class="sub"> ${d}</span></span><b>${rsc(M[k])}<span class="sub">/100</span> <span class="${k === "risk" || k === "over" ? rcls(-dv) : rcls(dv)}" style="font-size:12px">${rN(dv) ? "" : (dv > 0 ? "▲" : dv < 0 ? "▼" : "") + Math.abs(dv).toFixed(0)}</span></b></div>${bar(M[k], col)}</div>`; }).join("")}
  </section>`;
  // trạng thái
  tong += mefiChart(t, D);
  tong += `<section class="card"><div class="label">Market state</div><div class="rdstate">${STATE_ICON[t.state] || ""} <b>${esc(STATE_VN[t.state] || t.state)}</b> <span class="sub">(${esc(t.state)})</span></div>
    <div class="sub" style="text-align:center;margin:6px 0">Hôm qua: ${esc(STATE_VN[D.state_1d] || D.state_1d || "–")} · 7 ngày trước: ${esc(STATE_VN[D.state_7d] || D.state_7d || "–")}</div>
    <p class="sub" style="margin:0">${esc(D.state_y_nghia || "")}</p></section>`;
  // các tab kiểu A1Radar Token Health Scan
  // tên tab theo câu hỏi của quy trình (19/12/2026): dòng tiền → cá voi & ví → vùng giá
  const TABS = [["tong", "Tổng quan"], ["flow", "Dòng tiền"], ["holder", "Cá voi & ví"], ["bands", "Vùng giá"], ["clus", "Cụm ví"], ["khac", "Phái sinh · Mở khoá"]];
  const tab = TABS.some(([k]) => k === RD.ttab) ? RD.ttab : "tong";
  h += tomTat(t, D);
  h += `<div class="rdtabs rdtt" role="tablist" id="rdTabs">${TABS.map(([k, n]) => `<button role="tab" data-rset="ttab" data-rval="${k}" class="${tab === k ? "on" : ""}" aria-selected="${tab === k}">${n}</button>`).join("")}</div>`;
  h += tab === "tong" ? tong : tab === "flow" ? mfiCard(t, D) + netChart(t, D) + flowCard(t, D) : tab === "bands" ? bandCard(t, D)
    : tab === "holder" ? tichLuyCard(t) + (D.holder && !D.holder.bo ? giniCard(t, D) : "") + holderCards(t, D) : tab === "clus" ? clusBody(t, D) : perpCard(D) + unlockCard(D);
  h += `<p class="sub" style="text-align:center;margin:16px 0 4px">Nến ngày ${esc(D.ngay_nen || "")} · mọi công thức là QBK tự đặt (docs/A1RADAR_NGHIEN_CUU.md), chỉ tham khảo</p>`;
  return h;
}

// Tóm tắt nhanh đầu trang coin (19/12/2026, chủ duyệt): đi theo quy trình của chủ – ngành → dòng tiền → cá voi → tập trung ví
// → vùng giá. Chỉ đọc lại số đã có (không chấm điểm mới, không luật); bấm ô để sang tab chi tiết
function tomTat(t, D) {
  const o = (go, k, v, sub, mau) => `<button class="tile rdq" ${go}><div class="k">${k}</div><div class="v"${mau ? ` style="color:${mau}"` : ""}>${v}</div><div class="k">${sub}</div></button>`;
  const tb = (k) => `data-rset="ttab" data-rval="${k}" data-rjump="1"`;
  const xanh = "#16a34a", do_ = "#dc2626", mau = (x) => rN(x) || !x ? "" : x > 0 ? xanh : do_;
  const usd = (x) => rN(x) ? "–" : (x > 0 ? "+" : x < 0 ? "−" : "") + fUsd(Math.abs(x), 1);
  let h = "";
  // 1 · ngành chứa coin: ngành có mua ròng hôm qua lớn nhất
  const ng1 = (RADAR.nganh || []).filter((g) => (g.coins || []).some((c) => c.td === t.sym) && !rN(g.net1)).sort((a, b) => b.net1 - a.net1);
  const ng = ng1.filter((g) => g.so_td >= 3);      // dưới 3 coin theo dõi thì số của ngành chỉ là số của chính coin
  const g0 = ng[0], vao = ng.filter((g) => g.net1 > 0).length;
  h += g0 ? o(`data-rsm="${esc(g0.id)}"`, g0.net1 > 0 ? "Ngành được mua nhiều nhất" : "Ngành bị bán ít nhất", esc(g0.ten), `mua ròng hôm qua ${usd(g0.net1)} · ${vao}/${ng.length} ngành tiền vào`, mau(g0.net1))
    : o(tb("tong"), "Ngành", "–", ng1.length ? "các ngành của coin này có dưới 3 coin theo dõi nên không xếp" : "chưa có số dòng tiền ngành của coin này");
  // 2 · mua − bán chủ động Binance spot
  const F = D.flow || {};
  h += o(tb("flow"), "Mua ròng Binance 7 ngày", usd(F.net_7d), `1 ngày ${usd(F.net_1d)} · 30 ngày ${usd(F.net_30d)}`, mau(F.net_7d));
  // 3 · cá voi: dòng ví top 1–100 (đã bỏ ví sàn / hợp đồng)
  const H = D.holder, HF = (H && H.flow) || {};
  const soVi = Math.min(100, (H && H.so_vi_top) || 100), chot = H && H.tre > 0 ? ` · số ngày ${esc(fDate(H.ngay_anh)).slice(0, 5)}` : "";
  h += H && !H.bo && HF.nhan ? o(tb("holder"), `Cá voi (top ${soVi} ví) ${HF.ngay_xet} ngày`, esc(HF.nhan), `7 ngày ${fAmtS(HF.net_7)} · ${Math.min(30, HF.so_ngay)} ngày ${fAmtS(HF.net_30)} ${esc(t.sym)}${chot}`,
      HF.nhan === "Tích luỹ" ? xanh : HF.nhan === "Phân phối" ? do_ : "")
    : o(tb("holder"), `Cá voi (top ${soVi} ví)`, "–", esc(H && H.bo ? H.bo : viKo(H) || giniWhy(D) || "đang gom ảnh chụp holder"));
  // 4 · DSSI · 5 · sức tích luỹ · 6 · ví vốn chiến lược
  const S = t.dssi && !rN(t.dssi.th) ? t.dssi : null;
  h += S ? o(tb("holder"), "DSSI (0–100)", S.v.toFixed(1), esc(S.vung), dsCol(S.vung)) : o(tb("holder"), "DSSI (0–100)", "–", viNgan(H) || (!H || H.bo ? "coin này chưa có nguồn số ví nên không chấm" : "chưa đủ 30 ngày lịch sử holder"));
  const A = t.acc && !rN(t.acc.diem) ? accBac(accPct(t)) : null;
  h += A ? o(tb("holder"), "Sức tích luỹ", accPct(t).toFixed(0) + "%", A[1], A[2]) : o(tb("holder"), "Sức tích luỹ", "–", viNgan(H) || (!H || H.bo ? "coin này chưa có nguồn số ví nên không chấm" : "chưa có số"));
  const E = t.elite && t.elite.gia_tri > 0 ? t.elite : null;
  h += E ? o(tb("holder"), "Ví vốn chiến lược 24h", usd(E.n1), `đang giữ ${fUsd(E.gia_tri, 1)}`, mau(E.n1)) : o(tb("holder"), "Ví vốn chiến lược", "–", "không có ví quỹ / MM có nhãn");
  // 7 · độ tập trung ví (Gini giảm = nguồn cung lan rộng)
  h += rN(t.gini) ? o(tb("holder"), "Tập trung ví (Gini)", "–", esc(giniWhy(D) || "chưa có số"))
    : o(tb("holder"), "Tập trung ví (Gini)", t.gini.toFixed(3), rN(t.gini_7d) ? "7 ngày: chưa đủ lịch sử" : `7 ngày ${giniDoi(t.gini_7d) ? `${t.gini_7d > 0 ? "+" : ""}${t.gini_7d.toFixed(3)} · ${giniDoi(t.gini_7d)}` : "không đổi"}`, giniDoi(t.gini_7d) ? mau(-t.gini_7d) : "");
  // 8 · giá đang nằm ở dải nào của Smart Band (Realized → Diamond)
  const L = (D.bands || {}).muc || {}, p = t.gia;
  if (L.realized && !rN(p)) {
    const i = BAND_LV.findIndex(([k]) => L[k] && p >= L[k]);
    const v = i === 0 ? "Trên Realized" : i > 0 ? `${BAND_LV[i - 1][1]} – ${BAND_LV[i][1]}` : `Dưới ${BAND_LV[BAND_LV.length - 1][1]}`;
    h += o(tb("bands"), "Vùng giá Smart Band", v, `giá ${p >= L.realized ? "cao hơn" : "thấp hơn"} Realized ${Math.abs((p / L.realized - 1) * 100).toFixed(1)}%`);
  } else h += o(tb("bands"), "Vùng giá Smart Band", "–", "chưa có dải giá");
  // 9 · điểm GEM
  h += o(tb("tong"), "Điểm GEM", rsc(t.diem.GEM), `trung bình ${gemN(t)}/7 điểm có số`, scoreColor(t.diem.GEM));
  return `<section class="card"><div class="label">Tóm tắt nhanh</div><div class="sub">Ngành → dòng tiền → cá voi → tập trung ví → vùng giá. Bấm ô để xem chi tiết.</div>
    <div class="grid2 rdqs">${h}</div>${info("Chỉ đọc lại số đã có ở các trang (không phải tín hiệu mua bán). Màu: xanh = tiền vào / gom / ví lan rộng, đỏ = tiền ra / xả / ví tập trung hơn. Ô ngành mở trang Động lượng ngành.")}</section>`;
}
// tab Cá voi & ví: các điểm tích luỹ đang nằm ở trang riêng (DSSI · Sức tích luỹ · Ví vốn chiến lược) gom về trang coin
function tichLuyCard(t) {
  const S = t.dssi && !rN(t.dssi.th) ? t.dssi : null, A = t.acc && !rN(t.acc.diem), E = t.elite && t.elite.gia_tri > 0 ? t.elite : null;
  if (!S && !A && !E) return "";
  const ac = A ? accBac(accPct(t)) : null;
  return `<section class="card"><div class="label">Điểm tích luỹ</div><div class="grid2">
    ${S ? `<div class="tile" style="grid-column:1/-1;border-left:3px solid ${dsCol(S.vung)}"><div class="k">DSSI · Tín hiệu tích luỹ</div><div class="v" style="color:${dsCol(S.vung)}">${S.v.toFixed(1)} <span class="sub">${esc(S.vung)}</span></div>
      <div class="k">Top Holders <b>${dsN(S.th)}</b>/40 · Strategic Capital <b>${dsN(S.sc)}</b>/40 · Perpetual <b>${S.quy_doi ? "–" : dsN(S.pp)}</b>/20${S.quy_doi ? " (không có phái sinh: quy thang 80 → 100)" : ""}</div></div>` : ""}
    ${A ? `<div class="tile"><div class="k">Sức tích luỹ</div><div class="v" style="color:${ac[2]}">${accPct(t).toFixed(1)}%</div><div class="k">${ac[1]}${rN(t.acc.u1) ? "" : ` · ròng 24h ${t.acc.u1 > 0 ? "+" : t.acc.u1 < 0 ? "−" : ""}${fUsd(Math.abs(t.acc.u1), 1)}`}</div></div>` : ""}
    ${E ? `<div class="tile"><div class="k">Ví vốn chiến lược</div><div class="v">${fUsd(E.gia_tri, 1)}</div><div class="k">24h ${signed(E.n1, fUsd)}${rN(E.pct) ? "" : ` · tỷ trọng nắm giữ ${E.pct.toFixed(2)}%`}</div></div>` : ""}</div>
    ${info("Cùng số với các trang Tín hiệu tích luỹ DSSI, Sức tích luỹ và Ví vốn chiến lược.")}</section>`;
}

// Lọc coin theo dòng tiền (11/12/2026, chủ duyệt): CODE CÓ LUẬT đã backtest (docs/LOC_COIN_DONG_TIEN.md, qbk/a1radar/dong_tien.py)
// Code tự lọc + giữ sổ ảo (17/12/2026: bỏ dòng AI nhận xét từng coin)
function locCard() {
  const L = RADAR.loc;
  if (!L) return `<section class="card rdai rdloc"><div class="label">Lọc dòng tiền (code)</div><p class="sub" style="margin:0">Chưa có kết quả: code lọc chạy mỗi sáng sau khi Smart Money tải xong nến ngày.</p></section>`;
  const g = L.cong || {}, so = L.so || {};
  const sym = (x) => hasCT(x) ? `<button class="chip" data-rpop="${esc(x)}">${esc(x)}</button>` : `<b>${esc(x)}</b>`;
  const pc = (x) => rN(x) ? "–" : fPct(100 * x, 1);
  const dong = (k, v) => v ? `<div class="rdaid"><span class="sub">${k}</span><span>${esc(v)}</span></div>` : "";
  const buoc = (n, t, body) => `<div class="rdai5"><span class="rdai5n">${n}</span><div><div class="rdai5t">${t}</div>${body}</div></div>`;
  const muc = (x) => (rN(x.gia) ? "" : dong("Chờ 0,5", fPx(x.gia)) + dong("Fibo 0,618", fPx(x.f618)) + (rN(x.ob) ? "" : dong("OB", fPx(x.ob)))
    + dong("Huỷ nếu", "khớp ≤ " + fPx(x.huy)) + dong("Hạn", "hết nến ngày " + fDate(x.het))) + dong("Giá nay", fPx(x.gia_nay));
  const DA_CO = ["Đã có lệnh chờ", "Đang giữ trong sổ"];   // không hiện mức Fibo mới (dễ nhầm với lệnh cũ)
  const tt = g.on === true ? ["xanh", "BẬT"] : g.on === false ? ["do", "TẮT"] : ["vang", "Không rõ (thiếu số)"];
  let h = `<section class="card rdai rdloc"><div class="row"><div class="label" style="margin:0">Lọc dòng tiền (code)</div><span class="sub">nến ngày ${esc(fDate(L.ngay))}</span></div>`;
  h += buoc(1, "Cổng thị trường", `<div class="rdkl ${tt[0]}">${tt[1]}${g.tat_lien ? ` <span>tắt ${g.tat_lien} ngày liền</span>` : ""}</div>
    ${dong("BTC", `${fPx(g.btc)} ${g.btc_ok === true ? "trên" : g.btc_ok === false ? "dưới" : "?"} MA50 ${fPx(g.ma50)}`)}
    ${dong("Stablecoin", `${pc(g.st_pct)} trong 30 ngày (ngày ${fDate(L.ngay)} so với 30 ngày trước)`)}
    ${g.tat3 ? `<p class="rdaip" style="color:var(--red)">Cổng tắt 3 ngày liền: bán mọi vị thế, huỷ mọi lệnh chờ.</p>` : ""}`);
  const top = (L.nganh || []).filter((x) => x.top);
  h += buoc(2, "Top 3 ngành mua ròng 14 ngày", top.length ? top.map((x, i) => `<div class="rdaid"><span class="sub">${i + 1}</span><span><b>${esc(x.ten)}</b> <span class="${rcls(x.ty_le)}">${pc(x.ty_le)}</span> <span class="sub">· ${x.so} coin</span></span></div>`).join("")
    : `<p class="rdaip sub">Không ngành nào đang mua ròng – không tìm lệnh mới.</p>`);
  const uv = L.uv || [];
  h += buoc(3, `Coin có tín hiệu hôm nay <span class="sub">(Ignition / MFI spike)</span>`, uv.length ? uv.map((x) => `<div class="rdaic">${sym(x.sym)}<div>
      <div>${esc(x.ten_nganh)} · ${esc((x.tin || []).join(" + "))} · <b>${esc(x.tt)}</b>${x.tt !== "Đặt lệnh chờ" && !DA_CO.includes(x.tt) && !rN(x.gia) ? ` <span class="sub">(mức dưới chỉ tham khảo – chưa đặt)</span>` : ""}</div>
      ${DA_CO.includes(x.tt) ? dong("Giá nay", fPx(x.gia_nay)) : muc(x)}</div></div>`).join("")
    : `<p class="rdaip sub">Hôm nay không coin nào trong 3 ngành có tín hiệu.</p>`);
  const tr = L.treo || [];
  h += buoc(4, `Lệnh chờ đang sống <span class="sub">(${tr.length})</span>`, tr.length ? tr.map((x) => `<div class="rdaic">${sym(x.sym)}<div>
      <div>${esc(x.ten_nganh)} · đặt sau nến ngày ${esc(fDate(x.ngay))}</div>${muc(x)}</div></div>`).join("")
    : `<p class="rdaip sub">Không có lệnh chờ.</p>`);
  const ps = L.pos || [], dg = (so.dong || []).slice(0, 5), nk = (L.nk || []).filter((x) => x.loai !== "dat").slice(0, 6);
  const NK = {khop: "Khớp mua", ban: "Bán", huy_day: "Huỷ (thủng đáy vùng)", het_han: "Hết hạn", huy_cong: "Huỷ (cổng tắt)"};
  h += buoc(5, `Sổ ảo <span class="sub">(${ps.length}/5 vị thế)</span>`, (ps.length ? ps.map((p) => `<div class="rdaic">${sym(p.sym)}<div>
      <div>${esc(p.ten_nganh)} · vào ${fPx(p.gia)} ngày ${esc(fDate(p.ngay))} · nay ${fPx(p.cuoi)} <span class="${rcls(p.lai)}">${pc(p.lai)}</span>${p.thieu ? ` <span class="sub">· thiếu nến hôm nay</span>` : ""}</div>
      ${p.ban ? `<div class="rdaid"><span class="sub" style="color:var(--red)">Bán</span><span>giá mở cửa hôm nay – ${esc((p.thoat || []).join(", "))}</span></div>` : ""}</div></div>`).join("")
    : `<p class="rdaip sub">Chưa giữ coin nào.</p>`)
    + dong("Kết quả", `từ ${fDate(L.bat_dau)}: ${pc(so.lai)} · ${so.so_lenh || 0} lệnh đã đóng${so.so_lenh ? `, thắng ${so.thang}` : ""}`)
    + (nk.length ? `<div class="sub" style="margin-top:6px">Vừa xảy ra</div>` + nk.map((x) => dong(fDate(x.ngay).slice(0, 5), `${NK[x.loai] || x.loai} ${x.sym} ${fPx(x.gia)}${rN(x.lai) ? "" : " (" + pc(x.lai) + ")"}`)).join("") : "")
    + (dg.length ? `<div class="sub" style="margin-top:6px">Lệnh đã đóng gần nhất</div>` + dg.map((x) => dong(x.sym, `${fDate(x.vao).slice(0, 5)} → ${fDate(x.ra).slice(0, 5)} · ${pc(x.lai)}${(x.ly_do || []).length ? " · " + x.ly_do.join(", ") : ""}`)).join("") : ""));
  h += info("Code lọc đúng luật đã backtest (docs/LOC_COIN_DONG_TIEN.md): cổng BTC trên MA50 + stablecoin tăng 30 ngày → top 3 ngành mua ròng 14 ngày → coin có Ignition / MFI spike → lệnh chờ Fibo 0,5 sóng 30 ngày, sống 10 ngày, khớp thủng đáy 30 ngày × 0,99 thì huỷ → tối đa 5 vị thế → thoát khi ngành rời top 3 / bán ròng 3 ngày liền / cổng tắt 3 ngày liền (bán giá mở cửa hôm sau). Fibo 0,618 và OB chỉ để tham khảo. Sổ ảo giả định lệnh khớp đúng luật – anh tự đặt lệnh trên sàn. Rổ là top 200 vốn hoá của Smart Money (backtest 177 coin). Không đảm bảo lãi.");
  return h + `</section>`;
}

function pentagon(vals, delta, labels) {
  const cx = 150, cy = 118, R = 88, n = 5;
  const pt = (k, v) => { const a = -Math.PI / 2 + k * 2 * Math.PI / n, r = R * Math.max(0, Math.min(100, v || 0)) / 100; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const ring = (f) => Array.from({length: n}, (_, k) => pt(k, f * 100).map((x) => x.toFixed(1)).join(",")).join(" ");
  const today = vals.map((v, k) => pt(k, v).map((x) => x.toFixed(1)).join(",")).join(" ");
  const yest = vals.map((v, k) => pt(k, rN(v) || rN(delta[k]) ? v : v - delta[k]).map((x) => x.toFixed(1)).join(",")).join(" ");
  const lab = labels.map((l, k) => { const [x, y] = pt(k, 128); return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" class="rdpl">${l} ${rsc(vals[k])}</text>`; }).join("");
  return `<svg viewBox="0 0 300 240" class="rdsvg" style="max-width:340px;margin:0 auto;display:block" role="img" aria-label="Biểu đồ 5 chỉ số MEFI">
    ${[0.25, 0.5, 0.75, 1].map((f) => `<polygon points="${ring(f)}" fill="none" stroke="#e3e8ee"/>`).join("")}
    <polygon points="${yest}" fill="none" stroke="#8a97a6" stroke-dasharray="4 3"/>
    <polygon points="${today}" fill="rgba(31,94,255,.16)" stroke="#1f5eff" stroke-width="2"/>${lab}</svg>
    <div class="legend" style="justify-content:center"><span><i class="dot" style="background:#1f5eff"></i>Hôm nay</span><span><i class="dot" style="background:#8a97a6"></i>Hôm qua (nét đứt)</span></div>`;
}

const EV = {mfi: ["MFI spike", "#7c4dcc"], momentum: ["Momentum", "#2fb37a"], ignition: ["Ignition", "#f08c00"], blaze: ["Blaze", "#d6336c"],
            whale: ["Whale (cá voi gom)", "#1f5eff"], whale_ban: ["Cá voi xả", "#b4271d"], shark: ["Shark (cá mập gom)", "#0a9396"], shark_ban: ["Cá mập xả", "#e0645a"]};
function mfiCard(t, D) {
  const C = D.chuoi || {}, n0 = (C.d || []).length, R = Math.min(RD.mfiR, n0);
  if (!n0) return "";
  const s = n0 - R, d = C.d.slice(s), c = C.c.slice(s), m = C.mfi.slice(s), ev = C.ev.slice(s), ln = C.lnc.slice(s);
  const W = 600, H = 230, top = 16, ph = 130, bh = 60, n = d.length, bw = W / n;
  const cv = c.filter((x) => !rN(x)), lo = Math.min(...cv), hi = Math.max(...cv);
  const py = (x) => top + (1 - (x - lo) / ((hi - lo) || 1)) * ph;
  const mm = Math.max(...m.filter((x) => !rN(x)), 1e-9);
  let svg = "";
  d.forEach((dd, i) => {
    const e = ev[i] || [], hh = rN(m[i]) ? 0 : m[i] / mm * bh;
    const col = e.includes("blaze") ? EV.blaze[1] : e.includes("ignition") ? EV.ignition[1] : e.includes("momentum") ? EV.momentum[1] : e.includes("mfi") ? EV.mfi[1] : "#9aa8b8";
    svg += `<rect x="${(i * bw + bw * 0.15).toFixed(1)}" y="${(H - hh).toFixed(1)}" width="${Math.max(bw * 0.7, 1).toFixed(1)}" height="${hh.toFixed(1)}" fill="${col}" opacity="${col === "#9aa8b8" ? 0.55 : 1}"><title>${esc(dd)} · MFI ${rN(m[i]) ? "–" : m[i].toFixed(3)}${e.length ? " · " + e.map((x) => (EV[x] || [x])[0]).join(", ") : ""}</title></rect>`;
  });
  const pts = c.map((x, i) => rN(x) ? null : `${(i * bw + bw / 2).toFixed(1)},${py(x).toFixed(1)}`).filter(Boolean);
  svg += `<polyline points="${pts.join(" ")}" fill="none" stroke="#0d1b2a" stroke-width="2"/>`;
  d.forEach((dd, i) => {
    const x = i * bw + bw / 2, e = ev[i] || [];
    if (ln[i]) svg += `<circle cx="${x.toFixed(1)}" cy="${py(c[i]).toFixed(1)}" r="3.4" fill="#e6b800" stroke="#fff" stroke-width="1"><title>${esc(dd)} · LNC (giá chạm vùng thanh khoản lớn nhất 90 ngày)</title></circle>`;
    let k = 0;
    for (const code of ["whale", "whale_ban", "shark", "shark_ban"]) if (e.includes(code)) {
      svg += `<text x="${x.toFixed(1)}" y="${(py(c[i]) - 10 - 14 * k).toFixed(1)}" text-anchor="middle" font-size="14">${code.startsWith("whale") ? "🐋" : "🦈"}</text>`;
      svg += `<circle cx="${x.toFixed(1)}" cy="${(py(c[i]) - 6 - 14 * k).toFixed(1)}" r="2" fill="${EV[code][1]}"><title>${esc(dd)} · ${EV[code][0]}</title></circle>`; k++;
    }
  });
  d.forEach((dd, i) => {
    const e = ev[i] || [];
    svg += `<rect x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" fill="transparent" data-tip="${esc(dd)} · MFI ${rN(m[i]) ? "–" : m[i].toFixed(4)} · giá ${esc(fPx(c[i]))}${e.length ? " · " + esc(e.map((x) => (EV[x] || [x])[0]).join(", ")) : ""}"/>`;
  });
  const used = new Set(ev.flat());
  const hd = D.holder || {};
  return `<section class="card"><div class="row"><div class="label" style="margin:0">Money Flow Index & giá</div>${hd.whale ? `<span class="chip" title="Giá ngày cá voi gom gần nhất · số lần trong 180 ngày">🐋 ${fPx(hd.whale_gia)} · ${hd.whale}</span>` : ""}</div>
    ${seg("mfiR", RD.mfiR, [[30, "30D"], [90, "90D"], [180, "180D"]])}
    ${chartWrap(`<svg viewBox="0 0 ${W} ${H + 16}" class="rdsvg" role="img" aria-label="Biểu đồ MFI và giá ${esc(t.sym)}">${svg}
      <line class="rdx" x1="0" x2="0" y1="0" y2="${H}" stroke="#0d1b2a" stroke-dasharray="3 3" visibility="hidden"/>
      <text x="2" y="12" class="rdax">${fPx(hi)}</text><text x="2" y="${top + ph + 4}" class="rdax">${fPx(lo)}</text>
      <text x="2" y="${H + 14}" class="rdax">${esc(d[0].slice(5))}</text><text x="${W - 2}" y="${H + 14}" class="rdax" text-anchor="end">${esc(d[n - 1].slice(5))}</text></svg>`)}
    <div class="sub">Chạm vào cột để xem ngày, Money Flow Index, giá</div>
    <div class="legend">${Object.entries(EV).filter(([k]) => used.has(k)).map(([, [nm, col]]) => `<span><i class="dot" style="background:${col}"></i>${nm}</span>`).join("")}<span><i class="dot" style="background:#e6b800;border-radius:50%"></i>LNC ${fPx(D.lnc)}</span></div>
    ${info("MFI = khối lượng 24h / vốn hoá. MFI spike: ≥ 2,5 lần trung vị 30 ngày. Momentum: tăng ≥ 5% với KL ≥ 1,5× TB20. Ignition: vượt đỉnh 30 ngày sau nền hẹp, KL ≥ 2×. Blaze: tăng ≥ 20% kèm KL bùng nổ. LNC: giá chạm mức có khối lượng lớn nhất 90 ngày. 🐋 / 🦈: nhóm ví top 1–100 / 101–500 gom (xả) ≥ 0,1% nguồn cung trong ngày.")}</section>`;
}

function holderCards(t, D, chiFlow) {
  const H = D.holder;
  if (!H) return `<section class="card"><div class="label">Holder · dòng ví theo thứ hạng</div><p class="sub" style="margin:0">Chưa có dữ liệu holder: đọc được token trên Ethereum, BNB Chain, Tron và Solana. Coin chuỗi riêng (BTC, SOL gốc, HYPE, Sui…) chưa có nguồn miễn phí.</p></section>`;
  if (H.bo) return `<section class="card"><div class="label">Holder</div><p class="sub" style="margin:0">${esc(H.bo)} – bỏ qua phần holder vì số liệu trên các chuỗi đọc được không đại diện.</p></section>`;
  const F = H.flow || {}, ch = F.chuoi || [];
  let h = "";
  const prog = viLine(H) + (H.dang_dung && H.dung_vt ? `<div class="banner">Đang dựng lại 90 ngày lịch sử holder: ${H.dung_vt[0]}/${H.dung_vt[1]} ví (Etherscan, làm dần mỗi lượt chạy).</div>` : "");
  const nhan = F.nhan ? `<span class="chip ${F.nhan === "Tích luỹ" ? "dm-ok" : F.nhan === "Phân phối" ? "dm-bad" : "dm-wait"}">● ${esc(F.nhan)}</span>` : "";
  const gtxt = rN(H.gini_7d) ? "" : giniDoi(H.gini_7d).replace("lan rộng", "nguồn cung lan rộng") || "không đổi";
  const kc = RD.coh < COH().length ? RD.coh : 0, R = Math.min(RD.flowR, ch.length), wr = ch.slice(ch.length - R), val = (r) => r[1][kc] || 0;
  const net = wr.reduce((a, r) => a + val(r), 0), usd = wr.reduce((a, r) => a + val(r) * (r[2] || 0), 0);
  const n7 = trongNgay(ch, 7).reduce((a, r) => a + val(r), 0), n30 = trongNgay(ch, 30).reduce((a, r) => a + val(r), 0), vao = wr.filter((r) => val(r) > 0).length;
  const kTen = R >= ch.length && RD.flowR > 180 ? "Tất cả" : R + "D";
  h += `<section class="card"><div class="row"><div class="label" style="margin:0">Bản đồ dòng tiền</div>${nhan}</div><div class="sub">Dòng tiền ròng của ${esc(t.sym)} theo nhóm thứ hạng ví</div>${prog}
    ${seg("coh", RD.coh, COH().map((x, i) => [i, x]))}
    <div class="grid2" style="margin-top:8px">
      <div class="tile"><div class="k">BIẾN ĐỘNG RÒNG · ${esc(kTen)} · ${esc(COH()[kc])}</div><div class="k ${rcls(net)}">${net > 0 ? "Đang tích luỹ" : net < 0 ? "Đang phân phối" : "Đứng yên"}</div><div class="v ${rcls(net)}">${fAmtS(net)} ${esc(t.sym)}</div><div class="k">≈ ${signed(usd, fUsd)} theo giá từng ngày</div></div>
      <div class="tile"><div class="k">GẦN NHẤT</div><div class="v" style="font-size:13px">7D <span class="${rcls(n7)}">${fAmtS(n7)}</span><br>${Math.min(30, ch.length)}D <span class="${rcls(n30)}">${fAmtS(n30)}</span></div></div>
      <div class="tile"><div class="k">SỐ NGÀY CÓ DÒNG VÀO</div><div class="v">${vao} <span class="sub">/ ${R}${R ? " · " + Math.round(100 * vao / R) + "%" : ""}</span></div>${R ? bar(100 * vao / R, "#2fb37a") : ""}</div>
      <div class="tile"><div class="k">MỨC ĐỘ TẬP TRUNG GINI</div><div class="v">${rN(H.gini) ? "–" : H.gini.toFixed(4)}</div><div class="k ${rcls(-H.gini_7d)}">${rN(H.gini_7d) ? "" : (H.gini_7d > 0 ? "+" : "") + H.gini_7d.toFixed(4) + " 7D · " + gtxt}</div></div>
    </div>
    ${ch.length ? flowMap(ch, RD.coh, t.sym) : `<p class="empty">Đang gom dữ liệu: cần ít nhất 2 ảnh chụp holder (mỗi ngày 1 lần).</p>`}
    ${info("Mỗi bong bóng = thay đổi số dư ròng của nhóm ví trong ngày (to = nhiều, xanh = gom, đỏ = xả). Đã bỏ ví sàn, hợp đồng cầu nối / pool / router và ví giao dịch dày" + (H.loai_bo ? ` (${H.loai_bo.san} ví sàn, ${H.loai_bo.hop_dong} hợp đồng, ${H.loai_bo.day} ví dày trong top ${H.so_vi_top})` : "") + ". Nguồn: " + esc(H.nguon || "") + "." + (H.chuoi === "Solana" ? " Solana: nguồn miễn phí chỉ trả 20 tài khoản lớn nhất (gộp theo ví chủ) và chưa có nhãn ví sàn – ví sàn lớn có thể bị tính như ví thường; ví chương trình (PDA: pool, vault, staking, multisig) đã bỏ." : "") + (H.ghi_chu ? " " + esc(H.ghi_chu) : ""))}</section>`;
  if (ch.length) h += heatCard(ch, F, t.sym);
  if (chiFlow) return h;
  h += clusterCard(H, t.sym);
  if ((H.top10 || []).length) {
    const LO = {ex: ["Sàn", "dm-bad"], ct: ["Hợp đồng", "dm-wait"], fund: ["Quỹ / MM", "dm-gom"], busy: ["Ví dày", "dm-wait"]};
    h += `<section class="card"><div class="label">Top 10 ví</div><div class="scrollx"><table class="tbl"><tr><th>#</th><th>Ví</th><th>% cung</th><th>7 ngày</th></tr>
      ${H.top10.map((x) => `<tr><td>${x.hang}</td><td style="text-align:left;white-space:normal"><code style="font-size:11px">${esc(x.vi)}</code>${x.loai && LO[x.loai] ? ` <span class="chip ${LO[x.loai][1]}">${LO[x.loai][0]}</span>` : ""}${x.ten ? `<div class="sub">${esc(x.ten)}</div>` : ""}</td><td>${rN(x.pct) ? "–" : x.pct.toFixed(2) + "%"}</td><td class="${rcls(x.c7)}">${fPct(x.c7, 2)}</td></tr>`).join("")}</table></div>
      ${!rN(H.be) ? `<div class="tile" style="margin-top:8px"><div class="k">Giá vốn TB nhóm ví đang gom 30 ngày</div><div class="v">${fPx(H.be)} <span class="sub">giá hiện tại = ${rN(H.gia_vs_be) ? "–" : H.gia_vs_be.toFixed(2)}× giá vốn</span></div></div>` : ""}
      ${H.fund_vi ? info(`${H.fund_vi} ví quỹ / MM có nhãn trong top; ròng 30 ngày ${fPct(H.fund_30d_pct, 3)} nguồn cung.`) : ""}</section>`;
  }
  return h;
}

function flowMap(ch, k, sym) {
  const R = Math.min(RD.flowR, ch.length), rows = ch.slice(ch.length - R);
  const W = 600, H = 200, top = 14, bh = 46, n = rows.length, bw = W / Math.max(n, 1);
  const pv = rows.map((r) => r[2]).filter((x) => !rN(x));
  const lo = Math.min(...pv), hi = Math.max(...pv);
  const py = (x) => top + (1 - (x - lo) / ((hi - lo) || 1)) * (H - top - 20);
  const nets = rows.map((r) => r[1][k] || 0), mx = Math.max(...nets.map(Math.abs), 1e-12);
  const usd = rows.map((r) => (r[1][k] || 0) * (r[2] || 0)), mu = Math.max(...usd.map(Math.abs), 1e-12);
  let svg = "";
  const pts = rows.map((r, i) => rN(r[2]) ? null : `${(i * bw + bw / 2).toFixed(1)},${py(r[2]).toFixed(1)}`).filter(Boolean);
  svg += `<polyline points="${pts.join(" ")}" fill="none" stroke="#5b6b7b" stroke-width="1.6"/>`;
  rows.forEach((r, i) => {
    const v = nets[i]; if (!v || rN(r[2])) return;
    const rad = 2 + 16 * Math.sqrt(Math.abs(v) / mx);
    svg += `<circle cx="${(i * bw + bw / 2).toFixed(1)}" cy="${py(r[2]).toFixed(1)}" r="${rad.toFixed(1)}" fill="${v > 0 ? "rgba(47,179,122,.45)" : "rgba(224,100,90,.55)"}" stroke="${v > 0 ? "#2fb37a" : "#e0645a"}"><title>${esc(r[0])} · ${fAmtS(v)} ${esc(sym)} (${fUsd(usd[i])})</title></circle>`;
  });
  const by = H + 4 + bh / 2;
  rows.forEach((r, i) => {
    const hh = Math.abs(usd[i]) / mu * (bh / 2);
    if (hh > 0.2) svg += `<rect x="${(i * bw + bw * 0.2).toFixed(1)}" y="${(usd[i] > 0 ? by - hh : by).toFixed(1)}" width="${Math.max(bw * 0.6, 1).toFixed(1)}" height="${hh.toFixed(1)}" fill="${usd[i] > 0 ? "#2fb37a" : "#e0645a"}"/>`;
  });
  svg += `<line x1="0" x2="${W}" y1="${by}" y2="${by}" stroke="#c3ccd6" stroke-dasharray="3 3"/>`;
  return `${seg("flowR", RD.flowR, [[30, "30D"], [90, "90D"], [180, "180D"], [9999, "Tất cả"]])}<svg viewBox="0 0 ${W} ${H + bh + 22}" class="rdsvg" role="img" aria-label="Flow map ${esc(COH()[k])}">${svg}
    <text x="2" y="10" class="rdax">${fPx(hi)}</text><text x="2" y="${H - 6}" class="rdax">${fPx(lo)}</text><text x="${W - 2}" y="${by - bh / 2 + 8}" class="rdax" text-anchor="end">${fUsd(mu, 1)}</text>
    <text x="2" y="${H + bh + 18}" class="rdax">${esc(rows[0][0].slice(5))}</text><text x="${W - 2}" y="${H + bh + 18}" class="rdax" text-anchor="end">${esc(rows[n - 1][0].slice(5))}</text></svg>
    <div class="legend"><span><i class="dot" style="background:#2fb37a"></i>Gom</span><span><i class="dot" style="background:#e0645a"></i>Xả</span><span>Cột dưới: USD ròng (= token × giá ngày đó)</span></div>`;
}

function heatCard(ch, F, sym) {
  const rows = ch.slice(-90), n = rows.length, W = 600, lab = 70, rh = 16, gap = 3, cw = (W - lab) / Math.max(n, 1);
  const grid = (sign) => {
    let s = "";
    for (let k = 0; k < COH().length; k++) {
      const vals = rows.map((r) => r[1][k] || 0).filter((v) => sign > 0 ? v > 0 : v < 0).map(Math.abs).sort((a, b) => a - b);
      const p90 = vals.length ? vals[Math.floor(vals.length * 0.9)] || vals[vals.length - 1] : 1;
      s += `<text x="0" y="${k * (rh + gap) + 12}" class="rdax">${esc(COH()[k])}</text>`;
      rows.forEach((r, i) => {
        const v = r[1][k] || 0, on = sign > 0 ? v > 0 : v < 0, a = on ? Math.min(1, Math.abs(v) / (p90 || 1)) : 0;
        s += `<rect x="${(lab + i * cw).toFixed(1)}" y="${k * (rh + gap)}" width="${Math.max(cw - 1, 0.6).toFixed(1)}" height="${rh}" rx="2" fill="${on ? (sign > 0 ? `rgba(10,155,106,${0.18 + 0.82 * a})` : `rgba(214,51,51,${0.18 + 0.82 * a})`) : "#eef1f5"}"><title>${esc(r[0])} · ${esc(COH()[k])} ${fAmtS(v)}</title></rect>`;
      });
    }
    return `<svg viewBox="0 0 ${W} ${COH().length * (rh + gap)}" class="rdsvg" role="img" aria-label="${sign > 0 ? "Ngày gom" : "Ngày xả"} theo nhóm ví">${s}</svg>`;
  };
  const G = F.gom || {}, X = F.xa || {};
  const peak = (p) => p ? `${esc(p[0].slice(8, 10) + "/" + p[0].slice(5, 7))} · ${esc(COH()[p[1]])} · ${fUsd(p[2])}` : "–";
  return `<section class="card"><div class="label">Áp lực theo nhóm ví · ${n} ngày</div>
    <div class="row" style="flex-wrap:wrap;gap:6px"><b class="ok">↑ Gom</b><span class="sub">tổng ${fAmtS(G.tong)} ${esc(sym)} ≈ ${fUsd(G.usd)} · dẫn đầu ${G.dan_dau === null || G.dan_dau === undefined ? "–" : esc(COH()[G.dan_dau]) + " " + (G.ty_le ?? "–") + "% số ngày"} · ngày đỉnh ${peak(G.dinh)}</span></div>
    ${grid(1)}
    <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px"><b class="bad">↓ Xả</b><span class="sub">tổng ${fAmtS(X.tong)} ${esc(sym)} ≈ ${fUsd(X.usd)} · dẫn đầu ${X.dan_dau === null || X.dan_dau === undefined ? "–" : esc(COH()[X.dan_dau]) + " " + (X.ty_le ?? "–") + "% số ngày"} · ngày đỉnh ${peak(X.dinh)}</span></div>
    ${grid(-1)}${info("Mỗi ô là một ngày; màu đậm = lượng gom / xả lớn so với chính nhóm đó.")}</section>`;
}

function pack(rs, W, H) {          // xếp các hình tròn không chồng nhau (xoắn ốc từ tâm)
  const out = [];
  rs.forEach((r) => {
    let placed = null;
    for (let t = 0; t < 2000 && !placed; t++) {
      const a = t * 0.35, d = t * 0.9, x = W / 2 + d * Math.cos(a), y = H / 2 + d * Math.sin(a);
      if (out.every((o) => Math.hypot(o.x - x, o.y - y) >= o.r + r + 2)) placed = {x, y, r};
    }
    out.push(placed || {x: W / 2, y: H / 2, r});
  });
  return out;
}
function bubbles(cs, color, sym) {
  if (!cs.length) return `<p class="empty">Không có cụm</p>`;
  const W = 300, H = 220, mx = Math.max(...cs.map((c) => Math.abs(c.tong)), 1e-12);
  const rs = cs.map((c) => 14 + 44 * Math.sqrt(Math.abs(c.tong) / mx));
  const pos = pack(rs, W, H);
  let s = "";
  cs.forEach((c, i) => {
    const p = pos[i];
    s += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.r.toFixed(1)}" fill="${color}" fill-opacity=".14" stroke="${color}" stroke-opacity=".5"><title>Cụm ${i + 1}: ${c.so_vi} ví · ${fAmtS(c.tong)} ${esc(sym)}</title></circle>`;
    const vs = c.vi.slice(0, 12), vm = Math.max(...vs.map(Math.abs), 1e-12);
    vs.forEach((v, j) => {
      const a = j * 2.4, d = p.r * 0.62 * Math.sqrt((j + 0.5) / vs.length), rr = Math.max(2, p.r * 0.32 * Math.sqrt(Math.abs(v) / vm));
      s += `<circle cx="${(p.x + d * Math.cos(a)).toFixed(1)}" cy="${(p.y + d * Math.sin(a)).toFixed(1)}" r="${rr.toFixed(1)}" fill="${color}" fill-opacity=".7"/>`;
    });
    if (p.r >= 22) s += `<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" class="rdbl">${fAmtS(c.tong)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="rdsvg" role="img" aria-label="Cụm ví">${s}</svg>`;
}
function clusterCard(H, sym) {
  const C = RD.cum === "7d" ? H.cum_7d : H.cum_24h;
  const dau = `<section class="card"><div class="row"><div class="label" style="margin:0">Cụm ví phối hợp</div></div>${seg("cum", RD.cum, [["24h", "24 giờ"], ["7d", "7 ngày"]])}`;
  if (!C) return H.cum_7d ? `${dau}<p class="empty">Không có số 24 giờ: ${H.tre > 0 ? `số ví đang là ngày ${esc(fDate(H.ngay_anh))}` : "lỡ ảnh chụp ngày trước"}</p></section>` : "";
  return `${dau}
    <div class="grid3" style="margin-top:8px"><div class="tile"><div class="k">Dòng ròng của cụm</div><div class="v ${rcls(C.rong)}">${fAmtS(C.rong)}</div></div>
      <div class="tile"><div class="k">Số cụm</div><div class="v">${C.so_cum_mua + C.so_cum_ban}</div><div class="k">${C.so_cum_mua} mua / ${C.so_cum_ban} bán</div></div>
      <div class="tile"><div class="k">Ví trong cụm</div><div class="v">${C.vi_mua + C.vi_ban}</div></div></div>
    <div class="grid2" style="margin-top:8px"><div class="tile"><div class="k">Tổng mua (cụm)</div><div class="v ok">${fAmtS(C.tong_mua)} ${esc(sym)}</div><div class="k">${C.vi_mua} ví</div></div>
      <div class="tile"><div class="k">Tổng bán (cụm)</div><div class="v bad">${fAmtS(-C.tong_ban)} ${esc(sym)}</div><div class="k">${C.vi_ban} ví</div></div></div>
    <div class="grid2" style="margin-top:8px"><div><div class="khoi ok">▲ Cụm mua · ${C.so_cum_mua}</div>${bubbles(C.mua || [], "#2fb37a", sym)}</div><div><div class="khoi bad">▼ Cụm bán · ${C.so_cum_ban}</div>${bubbles(C.ban || [], "#e0645a", sym)}</div></div>
    ${info("Cụm = các ví cùng mua (hoặc cùng bán) đúng cùng một lượng (trùng 4 chữ số) hoặc có nhịp giao dịch 14 ngày giống nhau – dấu hiệu một chủ tách nhiều ví. Theo ảnh chụp số dư mỗi ngày (top 1000 ví).")}</section>`;
}

function flowCard(t, D) {
  const F = D.flow || {};
  const z = (x) => x ? `${fPx(x[0])} – ${fPx(x[1])} <span class="sub">(${fUsd(x[2])})</span>` : "–";
  return `<section class="card"><div class="label">Dòng tiền trên sàn (Binance spot)</div>
    <div class="grid2"><div class="tile"><div class="k">Mua − bán chủ động 1 ngày</div><div class="v ${rcls(F.net_1d)}">${fUsd(F.net_1d)}</div></div>
      <div class="tile"><div class="k">7 ngày</div><div class="v ${rcls(F.net_7d)}">${fUsd(F.net_7d)}</div></div>
      <div class="tile"><div class="k">30 ngày</div><div class="v ${rcls(F.net_30d)}">${fUsd(F.net_30d)}</div></div>
      <div class="tile"><div class="k">90 ngày</div><div class="v ${rcls(F.net_90d)}">${fUsd(F.net_90d)}</div></div>
      <div class="tile"><div class="k">Tỷ lệ mua / bán 30 ngày</div><div class="v">${rN(F.mua_ban_30d) ? "–" : F.mua_ban_30d.toFixed(3)}</div></div>
      <div class="tile"><div class="k">KL hôm qua / TB20 · MFI14</div><div class="v">${rN(F.vol_x_tb20) ? "–" : F.vol_x_tb20.toFixed(2) + "×"} · ${rsc(F.mfi14)}</div></div></div>
    <div class="zone"><span>Vùng hỗ trợ (tiền mua tụ nhiều nhất)</span><b>${z(F.ho_tro)}</b></div>
    <div class="zone"><span>Vùng kháng cự (tiền bán tụ nhiều nhất)</span><b>${z(F.khang_cu)}</b></div></section>`;
}
// giá vốn theo thời gian nắm giữ (kiểu A1Radar Token Health Scan)
function gvCard(t, D) {
  const G = (D.gv_tuoi || []).filter((g) => !rN(g.vwap));
  if (!G.length) return "";
  const p = t.gia, vals = [...G.map((g) => g.vwap), p], lo = Math.min(...vals), hi = Math.max(...vals);
  const x = (v) => 4 + (v - lo) / ((hi - lo) || 1) * 92, xp = x(p), lai = G.filter((g) => p >= g.vwap).length;
  return `<section class="card"><div class="row"><div class="label" style="margin:0">Giá mua trung bình theo thời gian</div><span class="sub"><b class="ok">${lai}</b> / ${G.length} nhóm đang có lãi</span></div>
    <div class="rdgv rdgvh"><span></span><span class="rdgvt"><i style="left:${xp}%"></i><em style="left:${Math.max(18, Math.min(82, xp))}%">Hiện tại ${fPx(p)}</em></span><span></span></div>
    ${G.map((g) => { const xb = x(g.vwap), up = p >= g.vwap, col = up ? "#16a34a" : "#dc2626", pct = (p / g.vwap - 1) * 100;   // % theo giá trực tiếp, cùng giá với màu (số trong tệp là giá lúc gom)
      return `<div class="rdgv"><span>${esc(g.k)}</span><span class="rdgvt" title="Giá vốn ${esc(fPx(g.vwap))}"><b style="left:${Math.min(xp, xb)}%;width:${Math.abs(xp - xb)}%;background:${col}"></b><i style="left:${xp}%"></i><u style="left:${xb}%;background:${col}"></u></span><span class="${up ? "ok" : "bad"}" style="text-align:right;font-weight:700">${fPct(pct, 1)}</span></div>`; }).join("")}
    <div class="sub" style="margin-top:6px">Nguồn: nến ngày + nến tuần Binance spot (số chính xác của giá mua trung bình, không phải giá vốn on-chain theo tuổi coin)</div>
    ${info("Giá mua trung bình (VWAP = tổng giá trị ÷ tổng khối lượng trên Binance spot) của người mua trong từng khoảng thời gian: 24H = hôm qua, 1D–1W = từ 1 đến 7 ngày trước… Xanh = giá hiện tại cao hơn giá mua nhóm đó (họ đang lãi), đỏ = đang lỗ. Khoảng nào token chưa đủ nửa lịch sử thì để trống. Đối chiếu LINK 08/12/2026 với A1Radar: nhóm 1 tháng – 5 năm lệch dưới 3%.")}</section>`;
}
function beCard(t, D) {
  const B = D.be_mp || {};
  if (rN(B.be) || !B.be) return "";
  const p = t.gia, pct = (p / B.be - 1) * 100, mx = Math.max(p, B.be) * 1.25, col = pct >= 0 ? "#16a34a" : "#dc2626";
  return `<section class="card"><div class="label">Giá hoà vốn mô phỏng</div>
    <div class="row" style="align-items:center"><div class="big ${rcls(pct)}" style="font-size:30px">${fPct(pct, 1)}</div><span class="chip ${pct >= 0 ? "dm-ok" : "dm-bad"}">${pct >= 0 ? "Cao hơn" : "Thấp hơn"} giá vốn mô phỏng</span></div>
    <div class="rdbe"><b style="left:${Math.min(p, B.be) / mx * 100}%;width:${Math.abs(p - B.be) / mx * 100}%;background:${col}"></b><i style="left:${p / mx * 100}%"></i><u style="left:${B.be / mx * 100}%"></u></div>
    <div class="row sub"><span>Hiện tại <b>${fPx(p)}</b></span><span>BE <b style="color:#e08a00">${fPx(B.be)}</b></span></div>
    <div class="grid2" style="margin-top:8px"><div class="tile"><div class="k">Tỷ trọng nguồn cung</div><div class="v">${rN(B.ty_le) ? "–" : B.ty_le.toFixed(2) + "%"}</div></div>
      <div class="tile"><div class="k">Tổng chi phí</div><div class="v">${fUsd(B.chi_phi)}</div></div>
      <div class="tile"><div class="k">Lượng token</div><div class="v">${rN(B.token) ? "–" : Math.round(B.token).toLocaleString("en-US")}</div></div></div>
    ${info("Giá vốn trung bình của lượng mua chủ động ròng trên Binance spot 90 ngày (các ngày mua nhiều hơn bán). Giá dưới mức này = phần lớn người mua gần đây đang lỗ. A1Radar mô phỏng từ dữ liệu on-chain nên số khác.")}</section>`;
}
const BAND_LV = [["realized", "Realized", "#3b82f6"], ["balance", "Balance", "#a855f7"], ["delta", "Delta", "#f97316"],
  ["undervalue", "Undervalue", "#d4a106"], ["diamond", "Diamond", "#06b6d4"]];
const BAND_TL = {realized: 1, balance: 0.8, delta: 0.6, undervalue: 0.4, diamond: 0.2};
function pathOf(vals, x, y) {           // đường nối các điểm, đứt quãng chỗ thiếu số
  let p = "", pen = false;
  vals.forEach((v, i) => { if (rN(v)) { pen = false; return; } p += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); pen = true; });
  return p;
}
// nguồn của Realized: giá vốn on-chain thật (CoinMetrics) hay chỉ là giá mua TB 365 ngày trên Binance (09/12/2026)
function bandNguon(B) {
  const ng = B.nguon || "";
  if (ng.startsWith("onchain")) return `<div class="banner" style="background:#e8f7ee;border-color:#16a34a;color:#14532d">✓ Realized = <b>giá vốn on-chain thật</b> (CoinMetrics, số ngày ${esc(ng.slice(8).split("-").reverse().join("/"))})</div>`;
  if (ng === "vwap365") return `<div class="banner">⚠ Token này <b>chưa có giá vốn on-chain thật</b> từ nguồn miễn phí. Realized ở đây là <b>giá mua trung bình 365 ngày trên Binance</b> – con số khác giá vốn on-chain và có thể lệch nhiều (BTC 08/12/2026: 71,4k so với giá vốn thật 51,5k). Chỉ dùng để tham khảo, không coi các dải là chắc chắn.</div>`;
  return "";
}
function bandCard(t, D) {
  const B = D.bands || {}, L = B.muc || {}, C = D.chuoi || {};
  if (!L.realized) return "";
  if (!C.R) return `<section class="card"><div class="label">Smart Positioning · dải giá on-chain</div>
    <p class="sub" style="margin:0">Dải giá kiểu mới (các dải 80 / 60 / 40 / 20% Realized) sẽ có sau lượt Smart Money buổi sáng kế tiếp (khoảng 07:30–08:30).</p></section>`;
  const p = t.gia;
  let h = `<section class="card"><div class="row"><div class="label" style="margin:0">Smart Positioning · dải giá on-chain</div><span class="sub">BAND <b style="color:${scoreColor(B.BAND)}">${rsc(B.BAND)}</b></span></div>
    ${bandNguon(B)}
    <div class="rdbts">${BAND_LV.map(([k, n, col]) => { const x = (p / L[k] - 1) * 100;
      return `<div class="rdbt" style="border-top-color:${col}"><div class="k">${n}</div><div class="v">${fPx(L[k])}</div><div class="sub">giá ${x >= 0 ? "cao hơn +" : "thấp hơn "}${x.toFixed(1)}%</div></div>`; }).join("")}</div>`;
  const n0 = (C.d || []).length;
  if (n0 && C.o && C.R) {
    const s0 = n0 - Math.min(RD.spR, n0), sl = (a) => (a || []).slice(s0);
    const d = sl(C.d), o = sl(C.o), hi = sl(C.h), lo = sl(C.l), c = sl(C.c), q = sl(C.q), R = sl(C.R), e50 = sl(C.e50), e200 = sl(C.e200);
    const ema = RD.ema === "bat", n = d.length, W = 600, H = 420, top = 8, ph = 340, vb = 56, padR = 66, cw = (W - padR) / n;
    const vals = [...hi, ...lo].filter((x) => !rN(x));
    R.forEach((r) => { if (!rN(r)) vals.push(r, r * 0.2); });
    if (ema) [...e50, ...e200].forEach((x) => { if (!rN(x)) vals.push(x); });
    const ymax = Math.max(...vals), ymin = Math.min(...vals), py = (x) => top + (1 - (x - ymin) / ((ymax - ymin) || 1)) * ph, px = (i) => i * cw + cw / 2;
    const qm = Math.max(...q.filter((x) => !rN(x)), 1);
    let svg = "";
    d.forEach((dd, i) => {
      const hh = rN(q[i]) ? 0 : q[i] / qm * vb;
      svg += `<rect x="${(i * cw + cw * 0.15).toFixed(1)}" y="${(H - hh).toFixed(1)}" width="${Math.max(cw * 0.7, 0.8).toFixed(1)}" height="${hh.toFixed(1)}" fill="${c[i] >= o[i] ? "#2fb37a" : "#e0533d"}" opacity=".3"/>`;
    });
    const lab = [];
    BAND_LV.forEach(([k, nm, col]) => {
      const arr = R.map((r) => rN(r) ? null : r * BAND_TL[k]);
      svg += `<path d="${pathOf(arr, px, py)}" fill="none" stroke="${col}" stroke-width="1.8"/>`;
      if (!rN(arr[n - 1])) lab.push([py(arr[n - 1]), col, nm, arr[n - 1]]);
    });
    if (ema) {
      svg += `<path d="${pathOf(e50, px, py)}" fill="none" stroke="#0d1b2a" stroke-width="1.2"/><path d="${pathOf(e200, px, py)}" fill="none" stroke="#ec4899" stroke-width="1.2" stroke-dasharray="4 3"/>`;
      if (!rN(e50[n - 1])) lab.push([py(e50[n - 1]), "#0d1b2a", "EMA50", e50[n - 1]]);
      if (!rN(e200[n - 1])) lab.push([py(e200[n - 1]), "#ec4899", "EMA200", e200[n - 1]]);
    }
    d.forEach((dd, i) => {
      if (rN(o[i]) || rN(c[i])) return;
      const up = c[i] >= o[i], col = up ? "#16a34a" : "#dc2626", x = px(i), y1 = py(Math.max(o[i], c[i])), y2 = py(Math.min(o[i], c[i]));
      svg += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${py(hi[i]).toFixed(1)}" y2="${py(lo[i]).toFixed(1)}" stroke="${col}" stroke-width="1"/>`;
      svg += `<rect x="${(x - cw * 0.35).toFixed(1)}" y="${y1.toFixed(1)}" width="${Math.max(cw * 0.7, 0.8).toFixed(1)}" height="${Math.max(y2 - y1, 0.8).toFixed(1)}" fill="${col}"/>`;
    });
    lab.push([py(c[n - 1]), "#16a34a", "Giá", c[n - 1]]);
    lab.sort((a, b) => a[0] - b[0]);
    for (let j = 1; j < lab.length; j++) if (lab[j][0] - lab[j - 1][0] < 13) lab[j][0] = lab[j - 1][0] + 13;
    lab.forEach(([y, col, nm, v]) => {
      svg += `<rect x="${W - padR + 2}" y="${(y - 7).toFixed(1)}" width="${padR - 3}" height="13" rx="3" fill="${col}"><title>${esc(nm)}</title></rect><text x="${W - 3}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10" font-weight="700" fill="#fff">${esc(fPx(v))}</text>`;
    });
    d.forEach((dd, i) => {
      const parts = [`${dd} · đóng ${fPx(c[i])}`, `KL ${fUsd(q[i])}`, ...BAND_LV.map(([k, nm]) => `${nm} ${rN(R[i]) ? "–" : fPx(R[i] * BAND_TL[k])}`)];
      if (ema) parts.push(`EMA50 ${fPx(e50[i])}`, `EMA200 ${fPx(e200[i])}`);
      svg += `<rect x="${(i * cw).toFixed(1)}" y="0" width="${cw.toFixed(1)}" height="${H}" fill="transparent" data-tip="${esc(parts.join(" · "))}"/>`;
    });
    h += `<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">${seg("spR", RD.spR, [[30, "30D"], [90, "90D"], [180, "180D"]])}${seg("ema", RD.ema, [["bat", "EMA50/200"], ["tat", "Ẩn EMA"]])}</div>
      ${chartWrap(`<svg viewBox="0 0 ${W} ${H + 16}" class="rdsvg" role="img" aria-label="Giá ${esc(t.sym)} và các dải giá">${svg}
        <line class="rdx" x1="0" x2="0" y1="0" y2="${H}" stroke="#0d1b2a" stroke-dasharray="3 3" visibility="hidden"/>
        <text x="2" y="12" class="rdax">${fPx(ymax)}</text><text x="2" y="${top + ph}" class="rdax">${fPx(ymin)}</text>
        <text x="2" y="${H + 14}" class="rdax">${esc(d[0].slice(5))}</text><text x="${W - padR}" y="${H + 14}" class="rdax" text-anchor="end">${esc(d[n - 1].slice(5))}</text></svg>`)}
      <div class="sub">Chạm vào nến để xem giá, khối lượng, các dải và EMA của ngày đó</div>
      <div class="legend">${BAND_LV.map(([, nm, col]) => `<span><i class="dot" style="background:${col}"></i>${nm}</span>`).join("")}${ema ? `<span><i class="dot" style="background:#0d1b2a"></i>EMA50</span><span><i class="dot" style="background:#ec4899"></i>EMA200</span>` : ""}</div>`;
  }
  h += `<div class="gom" style="margin-top:8px">Giá ${fPx(p)} đang ở vùng <b>${esc(B.vung || "–")}</b>${B.be_cex ? ` · giá vốn dòng mua sàn 90 ngày ${fPx(B.be_cex)}` : ""}</div>
    ${B.du_365 === false ? `<div class="banner">Token lên sàn chưa đủ 365 ngày: giá mua TB tính từ ngày lên sàn.</div>` : ""}
    ${info("Realized Price = giá vốn trung bình của toàn bộ nguồn cung (tổng giá trị token lúc di chuyển lần cuối ÷ nguồn cung). Có số on-chain thật (CoinMetrics) thì dùng số thật; chưa có thì tạm dùng giá mua trung bình 365 ngày trên Binance và ghi rõ. Balance / Delta / Undervalue / Diamond = 80 / 60 / 40 / 20% Realized, giống A1Radar (kiểm trên số LINK của A1Radar). Backtest cũ 2022–2026 làm trên giá mua TB 365 ngày, chưa làm lại với giá vốn on-chain. Chỉ tham khảo.")}</section>`;
  return h;
}

function perpCard(D) {
  const P = D.perp || {};
  if (!P.ma && !P.hl) return `<section class="card"><div class="label">Phái sinh</div><p class="empty">Không có số futures của coin này trên Binance và Hyperliquid</p></section>`;
  return `<section class="card"><div class="label">Phái sinh</div><div class="grid2">
    ${P.ma ? `<div class="tile"><div class="k">Taker futures Binance 1 ngày · 7 ngày</div><div class="v"><span class="${rcls(P.lsdi_1d)}">${rN(P.lsdi_1d) ? "–" : P.lsdi_1d.toFixed(3)}</span> · <span class="${rcls(P.lsdi_7d)}">${rN(P.lsdi_7d) ? "–" : P.lsdi_7d.toFixed(3)}</span></div></div>
    <div class="tile"><div class="k">Battle money (KL futures) 1D · 7D</div><div class="v">${fUsd(P.battle_1d)} · ${fUsd(P.battle_7d)}</div></div>
    <div class="tile"><div class="k">Open interest · đổi 7 ngày</div><div class="v">${fUsd(P.oi)} <span class="${rcls(P.oi_7d_pct)}" style="font-size:12px">${fPct(P.oi_7d_pct, 1)}</span></div></div>
    <div class="tile"><div class="k">Long/short tài khoản · top trader</div><div class="v">${rN(P.ls_tk) ? "–" : P.ls_tk.toFixed(2)} · ${rN(P.top_ls) ? "–" : P.top_ls.toFixed(2)}</div></div>` : ""}
    ${P.hl ? `<div class="tile"><div class="k">Funding Hyperliquid (năm)</div><div class="v ${rcls(-P.hl_funding_nam)}">${fPct(P.hl_funding_nam, 1)}</div></div><div class="tile"><div class="k">OI Hyperliquid</div><div class="v">${fUsd(P.hl_oi)}</div></div>` : ""}
    </div>${info("Taker futures Binance = (mua chủ động − bán chủ động) ÷ tổng khối lượng futures Binance: dương = phe long chủ động hơn. Khác Money LSDI ở trang Perp Trades (vốn mở / tăng vị thế Long so với Short của ví cá voi Hyperliquid). Nguồn data.binance.vision (trễ 1 ngày).")}</section>`;
}
function unlockCard(D) {
  const U = D.unlock;
  if (!U) return `<section class="card"><div class="label">Mở khoá token</div><p class="empty">DefiLlama không có lịch mở khoá của coin này</p></section>`;
  return `<section class="card"><div class="row"><div class="label" style="margin:0">Mở khoá token</div><span class="sub">UNLK <b style="color:${scoreColor(U.UNLK)}">${rsc(U.UNLK)}</b></span></div>
    <div class="grid2"><div class="tile"><div class="k">Mở khoá 30 ngày tới</div><div class="v">${rN(U.pct_30d) ? "–" : U.pct_30d.toFixed(2) + "%"} <span class="sub">lưu hành</span></div></div>
      <div class="tile"><div class="k">Đợt kế tiếp</div><div class="v">${U.k_t ? ngayTs(U.k_t) : "–"}</div><div class="k">${U.k_t ? `${rN(U.k_mc) ? "" : U.k_mc.toFixed(2) + "% lưu hành · "}còn ${conLai(U.k_t)}` : "lịch không còn đợt nào"}</div>${dotDen(U)}${dotLon(U)}</div></div>${info("Nguồn DefiLlama emissions.")}</section>`;
}

// ---------- sự kiện ----------
document.addEventListener("click", (e) => {
  if (TAB === "radar" && !e.target.closest(".rdpk")) pkCloseAll();       // chạm ra ngoài: đóng khung gợi ý token
  const t = e.target.closest("[data-rpkv],[data-rpke],[data-rpkx],[data-rfav],[data-rsm],[data-rfloat],[data-tip],[data-rview],[data-rsym],[data-rback],[data-rset],[data-rsec],[data-rmore],[data-rreload],[data-rctre],[data-rpop],[data-rpopx],[data-rgo],[data-rgem],[data-rmenu],[data-rnbrx]");
  if (!t || TAB !== "radar") return;
  if (t.dataset.rgem) {                      // thẻ coin ngoài danh sách → Gem Radar (giá trực tiếp của token đó)
    const id = t.dataset.rgem, r = RD.pop ? liveRow(RD.pop) : null;
    if (r && r.id === id && !rN(r.gia) && !(EXT[id] && EXT[id].t))   // dùng luôn số trực tiếp vừa hiện trên thẻ (đỡ 1 lượt gọi CoinGecko)
      EXT[id] = {luc: BUB && BUB.luc ? BUB.luc : Date.now(), t: {id, sym: r.sym, ten: r.ten || r.sym, img: r.img, hang: r.hang, gia: r.gia,
        c24: (r.p || {})["1d"], c7: (r.p || {})["1w"], c30: (r.p || {})["1m"], mcap: r.mcap, vol: r.vol}};
    RD.pop = null; RD.view = "gem"; RD.gmExt = id; RD.sym = null; RD.menu = false; PK.q.go = "";
    rdSave(); render(); navPush(); window.scrollTo(0, 0); return;
  }
  if (t.dataset.rmenu) { RD.menu = !RD.menu; render(); return; }
  if (t.dataset.rpkv) {                      // chọn token trong khung gợi ý
    const k = t.dataset.rpkv, v = t.dataset.rval;
    if (k === "tk") { tkSet(v); RD.gmExt = null; } else RD[k] = v;
    PK.q[k] = "";
    rdSave(); render(); return;
  }
  if (t.dataset.rpke) { RD.gmExt = t.dataset.rpke; PK.q.tk = ""; render(); return; }   // token ngoài danh sách (Gem Radar)
  if (t.dataset.rpkx) { RD[t.dataset.rpkx] = ""; render(); return; }
  if (t.dataset.rfav) {                      // ☆ Yêu thích (lưu trên máy)
    const x = t.dataset.rfav; RD.fav = isFav(x) ? RD.fav.filter((y) => y !== x) : [...(RD.fav || []), x].slice(-200);
    rdSave(); render(); return;
  }
  if (t.dataset.rsm) { RD.view = "sm"; RD.smT = "nganh"; RD.smSel = t.dataset.rsm; RD.sym = null; rdSave(); render(); navPush(); window.scrollTo(0, 0); return; }
  if (t.dataset.rnbrx) { delete NBR[t.dataset.rnbrx]; render(); return; }
  if (t.dataset.rfloat) { t.hidden = true; const ln = t.parentNode.querySelector(".rdx"); if (ln) ln.setAttribute("visibility", "hidden"); return; }
  if (t.dataset.tip !== undefined) {         // chạm biểu đồ: khung nổi ngay chỗ chạm + đường dọc (kiểu A1Radar)
    const wrap = t.closest(".rdchart"), fl = wrap && wrap.querySelector(".rdfloat");
    if (fl) {
      fl.innerHTML = t.dataset.tip.split(" · ").map((x, i) => i ? `<div>${esc(x)}</div>` : `<b>${esc(x)}</b>`).join("");
      rdDau(fl);
      fl.hidden = false;
      const r = t.getBoundingClientRect(), w = wrap.getBoundingClientRect(), cx = r.left + r.width / 2 - w.left;
      fl.style.left = Math.max(0, Math.min(w.width - fl.offsetWidth, cx > w.width / 2 ? cx - fl.offsetWidth - 10 : cx + 10)) + "px";
      const ln = wrap.querySelector(".rdx"), x = +t.getAttribute("x") + +t.getAttribute("width") / 2;
      if (ln) { ln.setAttribute("x1", x); ln.setAttribute("x2", x); ln.setAttribute("visibility", "visible"); }
    }
    return;
  }
  if (t.dataset.rgo) {                       // bấm ngành / hệ ở Bảng điều khiển: sang tab Ngành · Hệ, mở sẵn nhóm đó
    const g = (RADAR.nganh || []).find((x) => x.id === t.dataset.rgo);
    RD.view = "nganh"; RD.nhom = (g && g.nhom) || "nganh"; RD.nsort = "tien"; RD.openId = t.dataset.rgo; RD.sym = null;
    rdSave(); render(); navPush(); window.scrollTo(0, 0); return;
  }
  if (t.dataset.rpopx !== undefined) {       // đóng thẻ coin: nút ✕ hoặc chạm ra ngoài thẻ
    if (t.classList.contains("rdpop-bg") && e.target !== t) return;
    navUp(() => { RD.pop = null; });
    return;
  }
  if (t.dataset.rpop) {                      // coin có trang chi tiết: vào thẳng trang coin; coin ngoài danh sách: thẻ giá
    if (hasCT(t.dataset.rpop)) { goCoin(t.dataset.rpop); return; }
    const sub = !RD.pop; RD.pop = t.dataset.rpop; render(); navPush(sub); return;
  }
  if (t.dataset.rreload) { RADAR = null; RADAR_ERR = null; render(); return; }
  if (t.dataset.rctre) { CT_ERR = null; CT_RETRY = 0; loadCT(); render(); return; }
  if (t.dataset.rview) { RD.view = t.dataset.rview; RD.sym = null; RD.menu = false; RD.openId = null; rdSave(); render(); navPush(); window.scrollTo(0, 0); return; }
  if (t.dataset.rsym) { goCoin(t.dataset.rsym, t.dataset.rtab); return; }   // rtab: từ trang danh sách mở thẳng tab liên quan
  if (t.dataset.rback) { navUp(() => { RD.sym = null; }); return; }
  if (t.dataset.rmore) { RD.more = !RD.more; render(); return; }
  if (t.dataset.rsec !== undefined) { RD.openId = RD.openId === t.dataset.rsec ? null : t.dataset.rsec; render(); return; }
  if (t.dataset.rset) {
    const k = t.dataset.rset, v = t.dataset.rval, sc = t.closest(".rdscroll"), x = sc ? sc.scrollLeft : 0;
    if (k === "tk") { tkSet(v); RD.gmExt = null; }       // bảng Gem Radar: chọn token của riêng trang này
    else RD[k] = ["mfiR", "flowR", "coh", "spR"].includes(k) ? +v : v;
    rdSave(); render();
    if (sc) { const n = document.querySelector(".rdscroll"); if (n) n.scrollLeft = x; }   // giữ chỗ đang trượt của hàng lọc
    const tb = t.dataset.rjump && document.getElementById("rdTabs");       // ô Tóm tắt nhanh: cuộn tới tab vừa mở
    if (tb) window.scrollTo(0, tb.getBoundingClientRect().top + window.scrollY - 80);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.dataset && e.target.dataset.rpk) {    // Enter trong ô tìm token: chọn gợi ý đầu tiên
    e.preventDefault();
    const b = document.querySelector(`#rdpkl_${e.target.dataset.rpk} .rdpkr`);
    if (b) b.click();
    return;
  }
  const t = e.target.closest && e.target.closest(".rdmv[data-rsym],.rdmv[data-rpop],.rdcolr[data-rpop]");
  if (t && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); t.click(); }
});
document.addEventListener("input", (e) => {
  if (TAB === "radar" && e.target.dataset && e.target.dataset.rpk) {    // ô tìm token: chỉ vẽ lại khung gợi ý
    const k = e.target.dataset.rpk, q = e.target.value;
    PK.q[k] = q; pkShow(k);
    if ((PK.opt[k] || {}).ext && q.trim().length >= 2) {
      clearTimeout(PK.timer); PK.timer = setTimeout(() => { if (PK.q[k] === q) pkCgSearch(k, q); }, 450);
    }
    return;
  }
  if (TAB === "radar" && e.target.dataset && e.target.dataset.rq) {     // ô tìm trong từng trang: lọc ngay, giữ con trỏ
    const id = e.target.id, pos = e.target.selectionStart;
    RD[e.target.dataset.rq] = e.target.value;
    render();
    const el = document.getElementById(id);
    if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) { /* ô search không hỗ trợ */ } }
    return;
  }
  if (e.target.id !== "rdQ") return;
  RD.q = e.target.value;
  const box = document.getElementById("rdList"), cnt = document.getElementById("rdCnt");
  if (!box || !RADAR) return;
  const rows = tkRows();
  box.innerHTML = tokenRows(rows);
  rdDau(box);
  if (cnt) cnt.textContent = rows.length + " token";
});
document.addEventListener("change", (e) => {          // ô "Xếp theo" của tab Token · ô chọn token trang vùng giá
  if (TAB !== "radar") return;
  if (e.target.id === "rdSort") { RD.sort = e.target.value; rdSave(); render(); }
  if (e.target.id === "rdNbr") { RD.nbrS = e.target.value; render(); }
  if (e.target.id === "rdMmA" || e.target.id === "rdMmB") {
    const A = document.getElementById("rdMmA"), B = document.getElementById("rdMmB");
    let a = +A.value, b = +B.value;
    if (e.target.id === "rdMmA" && a >= b) b = a + 1;
    if (e.target.id === "rdMmB" && b <= a) a = b - 1;
    RD.mmA = String(Math.max(0, a)); RD.mmB = String(b); render(); return;
  }

});
// app đã mở (tự đăng nhập) trước khi tệp này tải xong: tải ngầm Smart Money luôn
if (PASS && !RADAR) loadRadar();
