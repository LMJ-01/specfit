// 본문 도해. 글에서 {{FIG:이름}} 으로 불러 씁니다.
//
// 왜 인라인 SVG 인가:
//   - 외부 요청이 없어 로딩이 늦지 않습니다
//   - CSS 변수를 그대로 읽어 다크모드가 자동으로 따라옵니다 (이미지였다면 두 벌이 필요합니다)
//   - 확대해도 안 깨집니다
//   - viewBox + width/height 를 박아 CLS 가 생기지 않습니다
//
// 색은 style.css 의 토큰만 씁니다. 여기서 새 색을 만들면 다크모드에서 깨집니다.

const COLOR = {
  fit: 'var(--fig-fit)', // VRAM 안에 들어간 몫
  over: 'var(--fig-over)', // 넘쳐서 CPU 로 간 몫
  soft: 'var(--bg-soft)',
  line: 'var(--border)',
  text: 'var(--fg)',
  mute: 'var(--fg-muted)',
  accent: 'var(--accent)',
};

/** 공통 래퍼. 제목은 스크린리더용이자 캡션입니다. */
function figure(title, w, h, body, caption) {
  return `<figure class="fig">
<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}">
<title>${title}</title>
${body}
</svg>
${caption ? `<figcaption>${caption}</figcaption>` : ''}
</figure>`;
}

const t = (x, y, s, opt = {}) =>
  `<text x="${x}" y="${y}" fill="${opt.fill || COLOR.text}" font-size="${opt.size || 13}"${
    opt.weight ? ` font-weight="${opt.weight}"` : ''
  }${opt.anchor ? ` text-anchor="${opt.anchor}"` : ''}>${s}</text>`;

const rect = (x, y, w, h, fill, opt = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${opt.r ?? 4}"${
    opt.stroke ? ` stroke="${opt.stroke}"` : ''
  }/>`;

/**
 * 모델이 VRAM 을 넘치면 나머지가 CPU 로 간다.
 * 이 사이트에서 가장 많이 반복하는 개념이라 그림 하나로 끝내는 편이 낫습니다.
 */
function vramOverflow() {
  const W = 640;
  const scale = 46; // 1GB 당 픽셀
  const vram = 8;
  const need = 10;
  const x0 = 16;

  const body = `
${t(x0, 22, '8GB 카드에 14B 모델을 올리면', { weight: 600, size: 14 })}

${rect(x0, 38, vram * scale, 40, COLOR.fit)}
${rect(x0 + vram * scale, 38, (need - vram) * scale, 40, COLOR.over)}
${t(x0 + (vram * scale) / 2, 63, 'VRAM 안 · 8GB', { anchor: 'middle', fill: '#fff', weight: 600 })}
${t(x0 + vram * scale + (need - vram) * scale / 2, 63, '+2GB', { anchor: 'middle', fill: '#fff', weight: 600, size: 12 })}

${t(x0 + (vram * scale) / 2, 98, '그래픽카드가 처리 — 빠름', { anchor: 'middle', fill: COLOR.mute, size: 12 })}
${t(x0 + vram * scale + (need - vram) * scale / 2, 98, 'CPU 로', { anchor: 'middle', fill: COLOR.mute, size: 12 })}

<line x1="${x0 + vram * scale}" y1="30" x2="${x0 + vram * scale}" y2="108" stroke="${COLOR.line}" stroke-dasharray="4 3"/>

${t(x0, 134, '이 2GB 때문에 전체가 느려집니다.', { weight: 600 })}
${t(x0, 154, '에러가 나는 게 아니라 속도만 떨어져서 원인을 알기 어렵습니다.', { fill: COLOR.mute, size: 12 })}`;

  return figure(
    '8GB 카드에 14B 모델을 올리면 2GB가 CPU로 넘어가 느려진다',
    W,
    168,
    body,
    '넘친 몫은 시스템 램과 CPU 가 떠맡습니다. 대역폭이 VRAM 의 10 분의 1 수준이라 그만큼 느려집니다.'
  );
}

/**
 * 필요 메모리의 구성. "컨텍스트만 줄이면 되지 않나" 를 막는 그림입니다.
 *
 * ⚠️ 2026-08-18 — kv 값을 0.2 → 0.75 로 고쳤습니다.
 *    계산기가 KV 캐시를 파라미터 수에 비례시키고 있었고 그 값을 그대로 썼습니다.
 *    실제로는 레이어 수를 따라갑니다 (gpu-data.js 의 kvPerK 주석 참고).
 *
 *    이 그림은 **A4 두세 장(4,096 토큰) 기준**입니다. 그 길이에서는 여전히
 *    가중치가 대부분이라 그림의 결론이 유지됩니다.
 *    다만 긴 컨텍스트에서는 KV 가 가중치에 육박하므로,
 *    이 그림을 "컨텍스트는 항상 작다" 로 읽히게 쓰면 안 됩니다.
 */
function memoryParts() {
  const W = 640;
  const scale = 52;
  const x0 = 16;
  const w = { weights: 8.8, kv: 0.75, over: 1 };

  const seg = (x, width, fill, label, sub) => `
${rect(x, 40, width, 38, fill)}
${t(x + width / 2, 64, label, { anchor: 'middle', fill: '#fff', weight: 600, size: 12 })}`;

  const x1 = x0;
  const x2 = x1 + w.weights * scale;
  const x3 = x2 + w.kv * scale;

  const body = `
${t(x0, 22, '14B 모델이 필요한 메모리 = 약 10.6GB  (A4 두세 장 기준)', { weight: 600, size: 14 })}

${seg(x1, w.weights * scale, COLOR.fit, '가중치 8.8GB')}
${seg(x2, w.kv * scale, COLOR.accent, '')}
${seg(x3, w.over * scale, COLOR.over, '여유 1GB')}

${t(x1, 98, '컨텍스트와 무관 — 항상 먼저 들어갑니다', { fill: COLOR.mute, size: 12 })}
${t(x3 + w.over * scale, 98, '↑ 컨텍스트 0.75GB', { anchor: 'end', fill: COLOR.mute, size: 12 })}

${t(x0, 128, '컨텍스트를 0 으로 해도 9.8GB 입니다.', { weight: 600 })}
${t(x0, 148, '8GB 카드에서 "짧게 물어보면 되지 않나" 가 통하지 않는 이유입니다.', { fill: COLOR.mute, size: 12 })}`;

  return figure(
    '짧은 길이에서는 가중치가 대부분이라 컨텍스트를 줄여도 소용이 없다',
    W,
    162,
    body,
    '가중치와 여유는 컨텍스트와 무관하게 먼저 들어갑니다. 그 합이 이미 VRAM 을 넘으면 컨텍스트를 줄여도 넘습니다. 반대로 아주 긴 내용을 다루면 컨텍스트 몫이 가중치에 육박하므로, 그때는 이야기가 달라집니다.'
  );
}

/** 램과 VRAM 의 역할 차이. */
function ramVsVram() {
  const W = 640;
  const box = (x, y, w, h, title, lines, accent) => `
${rect(x, y, w, h, COLOR.soft, { stroke: accent ? COLOR.accent : COLOR.line })}
${t(x + 14, y + 26, title, { weight: 700, size: 14, fill: accent ? COLOR.accent : COLOR.text })}
${lines.map((l, i) => t(x + 14, y + 50 + i * 20, l, { fill: COLOR.mute, size: 12 })).join('\n')}`;

  const body = `
${box(16, 16, 290, 116, 'VRAM (그래픽카드)', ['모델이 실제로 연산되는 곳', '빠릅니다 · 용량이 작습니다', '여기 다 올라가면 쾌적'], true)}
${box(334, 16, 290, 116, '시스템 램', ['모델을 읽어 올리는 통로', '느립니다 · 용량이 큽니다', 'VRAM 이 모자랄 때만 일합니다'])}

<path d="M306 74 L334 74" stroke="${COLOR.line}" stroke-width="2" marker-end="url(#fig-arrow)"/>
<defs><marker id="fig-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
<path d="M0 0 L8 4 L0 8 z" fill="${COLOR.line}"/></marker></defs>

${t(16, 160, '모델이 VRAM 에 다 들어가면 시스템 램은 거의 놀고 있습니다.', { weight: 600 })}
${t(16, 180, '그래서 램 16GB 로도 충분한 경우가 많습니다.', { fill: COLOR.mute, size: 12 })}`;

  return figure(
    'VRAM 은 연산하는 곳, 시스템 램은 모델을 읽어 올리는 통로',
    W,
    194,
    body,
    '둘은 대체재가 아닙니다. 램을 늘려도 VRAM 이 하는 일을 대신하지 못합니다.'
  );
}

/** 대역폭이 생성 속도를 정한다. */
function bandwidthLadder() {
  const W = 640;
  const rows = [
    ['RTX 5090', 1792],
    ['RTX 5070', 672],
    ['M5 Max (상위)', 614],
    ['RTX 5060 Ti', 448],
    ['M5 Pro', 307],
    ['M5', 153],
  ];
  const max = 1792;
  const barX = 150;
  const barW = 400;

  const body = `
${t(16, 22, '메모리 대역폭 — 모델이 다 올라간 뒤 속도를 정하는 값', { weight: 600, size: 14 })}
${rows
  .map(([name, bw], i) => {
    const y = 40 + i * 30;
    const w = Math.max(3, (bw / max) * barW);
    return `${t(16, y + 15, name, { size: 12 })}
${rect(barX, y + 3, w, 16, COLOR.accent, { r: 3 })}
${t(barX + w + 8, y + 15, bw + ' GB/s', { size: 11, fill: COLOR.mute })}`;
  })
  .join('\n')}

${t(16, 232, '용량이 "되느냐" 를 정하고, 대역폭이 "얼마나 빠르냐" 를 정합니다.', { weight: 600 })}`;

  return figure(
    '카드별 메모리 대역폭 비교',
    W,
    246,
    body,
    '같은 모델이 둘 다 VRAM 에 올라간다면, 그다음은 이 값이 체감을 가릅니다.'
  );
}

/**
 * 시스템 램과 GPU 의 대역폭 격차.
 * "CPU 로도 돌아간다는데 왜 이렇게 느리냐" 에 대한 답이 이 그림입니다.
 */
function cpuVsGpuBandwidth() {
  const W = 640;
  const rows = [
    ['RTX 5090', 1792, COLOR.accent],
    ['RTX 5070', 672, COLOR.accent],
    ['RTX 5060', 448, COLOR.accent],
    ['Mac M5', 153, COLOR.accent],
    ['DDR5-5600 듀얼', 89.6, COLOR.over],
    ['DDR4-3200 듀얼', 51.2, COLOR.over],
  ];
  const max = 1792;
  const barX = 160;
  const barW = 380;

  const body = `
${t(16, 22, '모델 가중치를 읽어오는 속도', { weight: 600, size: 14 })}
${rows
  .map(([name, bw, fill], i) => {
    const y = 40 + i * 30;
    const w = Math.max(3, (bw / max) * barW);
    return `${t(16, y + 15, name, { size: 12 })}
${rect(barX, y + 3, w, 16, fill, { r: 3 })}
${t(barX + w + 8, y + 15, bw + ' GB/s', { size: 11, fill: COLOR.mute })}`;
  })
  .join('\n')}

<line x1="${barX - 8}" y1="152" x2="${barX + barW}" y2="152" stroke="${COLOR.line}" stroke-dasharray="4 3"/>
${t(16, 148, '↑ 그래픽카드', { size: 11, fill: COLOR.mute })}
${t(16, 172, '↓ 시스템 램', { size: 11, fill: COLOR.mute })}

${t(16, 232, 'CPU 로 넘어간 몫은 이 아래쪽 속도로 처리됩니다.', { weight: 600 })}
${t(16, 252, '5060 과 DDR5 만 비교해도 5 배 차이입니다.', { fill: COLOR.mute, size: 12 })}`;

  return figure(
    '그래픽카드와 시스템 램의 메모리 대역폭 격차',
    W,
    266,
    body,
    'DDR5-5600 듀얼채널은 89.6GB/s 입니다. 5060(448) 의 5 분의 1, 5090(1792) 의 20 분의 1 입니다.'
  );
}

/** 해상도별 작업 영역. 모니터 글에서 "넓다" 를 숫자로 보여줍니다. */
function resolutionArea() {
  const W = 640;
  const s = 0.13; // 픽셀 → 도해 픽셀
  const boxes = [
    ['3840×2160 · 4K', 3840, 2160, COLOR.accent],
    ['2560×1440 · QHD', 2560, 1440, COLOR.fit],
    ['1920×1080 · FHD', 1920, 1080, COLOR.over],
  ];
  const x0 = 16;
  const y0 = 40;

  const body = `
${t(16, 22, '같은 화면에 들어가는 작업 영역', { weight: 600, size: 14 })}
${boxes
  .map(
    ([, w, h, fill]) =>
      `<rect x="${x0}" y="${y0}" width="${w * s}" height="${h * s}" fill="none" stroke="${fill}" stroke-width="2" rx="3"/>`
  )
  .join('\n')}
${boxes
  .map(([label, w, h, fill], i) => {
    const y = y0 + 24 + i * 22;
    return `${rect(x0 + 3840 * s + 24, y - 10, 12, 12, fill, { r: 2 })}
${t(x0 + 3840 * s + 44, y, label, { size: 12 })}`;
  })
  .join('\n')}
${t(x0 + 3840 * s + 44, y0 + 116, 'FHD 대비', { size: 11, fill: COLOR.mute, weight: 600 })}
${t(x0 + 3840 * s + 44, y0 + 136, '4K = 4.0배 · QHD = 1.8배', { size: 11, fill: COLOR.mute })}

${t(16, 336, '4K 는 FHD 네 장을 붙인 넓이입니다.', { weight: 600 })}
${t(16, 356, '다만 그대로 쓰면 글자가 작아서, 보통 배율을 올려 씁니다.', { fill: COLOR.mute, size: 12 })}`;

  return figure(
    'FHD·QHD·4K 의 작업 영역 넓이 비교',
    W,
    370,
    body,
    '넓이는 픽셀 수로 정해집니다. 4K 는 FHD 의 4 배, QHD 는 1.8 배입니다.'
  );
}

/** Ollama 첫 실행까지의 흐름. */
function ollamaFlow() {
  const W = 640;
  const step = (i, x, title, sub) => {
    const w = 176;
    return `${rect(x, 40, w, 76, COLOR.soft, { stroke: COLOR.line })}
${rect(x + 14, 54, 22, 22, COLOR.accent, { r: 11 })}
${t(x + 25, 70, String(i), { anchor: 'middle', fill: '#fff', weight: 700, size: 13 })}
${t(x + 46, 70, title, { weight: 600, size: 13 })}
${t(x + 14, 98, sub, { fill: COLOR.mute, size: 11 })}`;
  };
  const arrow = (x) =>
    `<path d="M${x} 78 L${x + 20} 78" stroke="${COLOR.line}" stroke-width="2" marker-end="url(#fig-arrow2)"/>`;

  const body = `
${t(16, 22, '설치부터 첫 답변까지', { weight: 600, size: 14 })}
<defs><marker id="fig-arrow2" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
<path d="M0 0 L8 4 L0 8 z" fill="${COLOR.line}"/></marker></defs>
${step(1, 16, '설치', '내려받아 실행')}
${arrow(192)}
${step(2, 232, '모델 받기', 'ollama pull')}
${arrow(408)}
${step(3, 448, '대화', 'ollama run')}

${t(16, 152, '명령어 두 줄이면 끝납니다.', { weight: 600 })}
${t(16, 172, '어려운 건 설치가 아니라 어떤 모델을 고르느냐입니다.', { fill: COLOR.mute, size: 12 })}`;

  return figure(
    'Ollama 설치, 모델 받기, 대화 세 단계',
    W,
    186,
    body,
    '설치 자체는 몇 분이면 됩니다. 판단이 필요한 지점은 모델 크기 선택입니다.'
  );
}

/**
 * 같은 모니터를 돌렸을 때 한 화면에 들어가는 코드 줄 수.
 *
 * "세로로 쓰면 더 보인다" 는 말은 많은데 얼마나 더 보이는지는 아무도 안 적습니다.
 * 픽셀 수는 그대로이고 배치만 바뀐다는 것을 그림 하나로 보여주는 편이 빠릅니다.
 */
function pivotLines() {
  const W = 640;
  const s = 0.075; // 화면 픽셀 → 도해 픽셀
  const LW = 2560 * s; // 가로 모드 너비 192
  const LH = 1440 * s; // 가로 모드 높이 108
  const PW = 1440 * s; // 세로 모드 너비 108
  const PH = 2560 * s; // 세로 모드 높이 192

  // 화면 안을 코드 줄로 채웁니다. 줄 간격을 두 화면에서 같게 두면
  // 들어가는 줄 수의 비가 그대로 눈에 보입니다 — 그게 이 그림의 전부입니다.
  const GAP = 7;
  const codeLines = (x, y, w, h) => {
    const out = [];
    let i = 0;
    for (let ly = y + 8; ly < y + h - 5; ly += GAP, i++) {
      // 줄마다 길이를 달리해 코드처럼 보이게 합니다
      const frac = 0.4 + ((i * 3) % 7) / 11;
      out.push(rect(x + 8, ly, (w - 16) * frac, 2, COLOR.mute, { r: 1 }));
    }
    return out.join('\n');
  };

  const top = 46;
  const lx = 16;
  const ly = top + (PH - LH) / 2; // 세로 화면과 가운데를 맞춥니다
  const px = 300;
  const labelA = top + PH + 24;
  const labelB = labelA + 18;

  const body = `
${t(16, 24, '같은 27인치 QHD 모니터를 돌리기만 했을 때', { weight: 600, size: 14 })}

${rect(lx, ly, LW, LH, COLOR.soft, { stroke: COLOR.line })}
${codeLines(lx, ly, LW, LH)}
${t(lx, labelA, '가로 · 2560×1440', { weight: 600, size: 12 })}
${t(lx, labelB, '약 75줄', { fill: COLOR.mute, size: 12 })}

${rect(px, top, PW, PH, COLOR.soft, { stroke: COLOR.accent })}
${codeLines(px, top, PW, PH)}
${t(px, labelA, '세로 · 1440×2560', { weight: 600, size: 12 })}
${t(px, labelB, '약 134줄', { fill: COLOR.accent, size: 12, weight: 600 })}

${t(452, top + 86, '1.8배', { size: 30, weight: 700, fill: COLOR.accent })}
${t(452, top + 110, '더 보입니다', { size: 12, fill: COLOR.mute })}
${t(452, top + 148, '픽셀 수는 그대로입니다.', { size: 12, fill: COLOR.mute })}
${t(452, top + 166, '배치만 바뀝니다.', { size: 12, fill: COLOR.mute })}`;

  return figure(
    '같은 모니터를 세로로 돌리면 코드가 약 1.8배 더 보인다',
    W,
    labelB + 14,
    body,
    '글꼴 14px · 줄 높이 19px 기준으로 계산했습니다. 실제로는 탭 막대와 상태 표시줄이 빠져 이보다 조금 적습니다.'
  );
}

/**
 * USB-C 케이블 안의 통로(레인) 4개를 어떻게 나누는가.
 *
 * "원케이블로 4K 되나요" 의 답이 조건부인 이유가 이 그림 하나입니다.
 * 말로 쓰면 길어지는데 그림으로는 두 줄이면 끝납니다.
 */
function usbcLanes() {
  const W = 640;
  const x0 = 16;
  const barX = 132;
  const lw = 84;
  const gap = 6;

  const lane = (i, y, fill, label) =>
    `${rect(barX + i * (lw + gap), y, lw, 28, fill, { r: 3 })}
${t(barX + i * (lw + gap) + lw / 2, y + 19, label, { anchor: 'middle', fill: '#fff', weight: 600, size: 11 })}`;

  const noteX = 500;

  const body = `
${t(x0, 22, 'USB-C 케이블 안의 통로 4개를 어떻게 나누느냐', { weight: 600, size: 14 })}

${t(x0, 63, '화면만', { weight: 600, size: 12 })}
${[0, 1, 2, 3].map((i) => lane(i, 44, COLOR.fit, '화면')).join('\n')}
${t(noteX, 58, '최대 해상도', { size: 11, fill: COLOR.mute })}
${t(noteX, 74, 'USB 는 느린 속도로', { size: 11, fill: COLOR.mute })}

${t(x0, 123, '화면 + USB', { weight: 600, size: 12 })}
${[0, 1].map((i) => lane(i, 104, COLOR.fit, '화면')).join('\n')}
${[2, 3].map((i) => lane(i, 104, COLOR.accent, 'USB')).join('\n')}
${t(noteX, 118, '화면 몫이 절반', { size: 11, fill: COLOR.mute })}
${t(noteX, 134, '허브가 제 속도로', { size: 11, fill: COLOR.mute })}

${t(x0, 176, '통로 수는 정해져 있고, 나눠 쓰면 화면 몫이 줄어듭니다.', { weight: 600 })}
${t(x0, 196, '"허브를 꽂으니 주사율이 떨어졌다" 는 고장이 아니라 이 구조입니다.', { fill: COLOR.mute, size: 12 })}`;

  return figure(
    'USB-C 레인 4개를 화면에만 쓸 때와 USB 와 나눠 쓸 때의 차이',
    W,
    210,
    body,
    '화면 신호와 USB 데이터가 같은 케이블을 나눠 씁니다. 압축(DSC)이 이 제약을 상당히 덜어주지만, 없애지는 못합니다.'
  );
}

/**
 * 정수 배율과 분수 배율의 차이.
 *
 * "5K 가 왜 더 선명한가" 를 PPI 로만 설명하면 반쪽입니다.
 * 논리 픽셀 하나가 물리 픽셀에 정확히 떨어지느냐가 실제 이유이고,
 * 그건 격자 두 개를 나란히 놓으면 설명이 끝납니다.
 */
function pixelScaling() {
  const W = 640;
  const cell = 15;
  const n = 8;
  const size = cell * n;
  const top = 56;

  const grid = (gx) => {
    const out = [rect(gx, top, size, size, COLOR.soft, { r: 2, stroke: COLOR.line })];
    for (let i = 1; i < n; i++) {
      out.push(
        `<line x1="${gx + i * cell}" y1="${top}" x2="${gx + i * cell}" y2="${top + size}" stroke="${COLOR.line}"/>`
      );
      out.push(
        `<line x1="${gx}" y1="${top + i * cell}" x2="${gx + size}" y2="${top + i * cell}" stroke="${COLOR.line}"/>`
      );
    }
    return out.join('\n');
  };

  // 논리 픽셀 경계. 정수 배율이면 물리 격자선 위에 정확히 얹히고,
  // 분수 배율이면 칸 한가운데를 지나갑니다.
  const overlay = (gx, step, color) => {
    const out = [];
    for (let v = step; v < size - 0.5; v += step) {
      out.push(
        `<line x1="${gx + v}" y1="${top}" x2="${gx + v}" y2="${top + size}" stroke="${color}" stroke-width="2.5"/>`
      );
      out.push(
        `<line x1="${gx}" y1="${top + v}" x2="${gx + size}" y2="${top + v}" stroke="${color}" stroke-width="2.5"/>`
      );
    }
    return out.join('\n');
  };

  const ax = 60;
  const bx = 380;

  const body = `
${t(16, 22, '가는 선이 실제 픽셀, 굵은 선이 화면에 그려질 경계', { weight: 600, size: 14 })}

${grid(ax)}
${overlay(ax, cell * 2, COLOR.fit)}
${t(ax, top + size + 26, '배율 200% — 정수', { weight: 600, size: 12 })}
${t(ax, top + size + 44, '경계가 픽셀 선에 딱 얹힘', { fill: COLOR.mute, size: 11 })}

${grid(bx)}
${overlay(bx, cell * 1.5, COLOR.over)}
${t(bx, top + size + 26, '배율 150% — 분수', { weight: 600, size: 12 })}
${t(bx, top + size + 44, '경계가 픽셀 한가운데를 지남', { fill: COLOR.mute, size: 11 })}

${t(16, top + size + 84, '오른쪽은 반 픽셀을 켤 수 없어 옆 픽셀에 흐리게 나눠 칠합니다.', { weight: 600 })}
${t(16, top + size + 104, '글자 테두리가 미세하게 뭉개지는 이유이고, PPI 와는 별개의 문제입니다.', { fill: COLOR.mute, size: 12 })}`;

  return figure(
    '정수 배율은 픽셀 경계가 맞고 분수 배율은 픽셀 한가운데를 지난다',
    W,
    top + size + 120,
    body,
    '논리 픽셀 하나가 물리 픽셀 정수 개에 떨어지면 어긋남이 없습니다. 27인치 5K 의 200% 가 그 경우입니다.'
  );
}

/**
 * 듀얼 채널 — 어느 슬롯에 꽂느냐로 갈린다.
 * "두 장 = 듀얼" 이 아니라는 것을 슬롯 그림으로 보여줍니다.
 * ⚠️ 슬롯-채널 배치는 통상 관례(A1 A2 B1 B2)입니다. 캡션에서 설명서 기준을 밝힙니다.
 */
function dualChannelSlots() {
  const W = 640;
  const slotW = 26;
  const slotH = 64;
  const gap = 14;
  const x0 = 150;

  // 한 줄: 슬롯 4개 중 filled 배열이 참인 자리에 램을 칠합니다.
  const row = (y, label, filled, color, verdict, verdictColor) => {
    let s = t(16, y + slotH / 2 + 5, label, { weight: 600 });
    for (let i = 0; i < 4; i++) {
      const x = x0 + i * (slotW + gap);
      s += rect(x, y, slotW, slotH, filled[i] ? color : COLOR.soft, {
        r: 3,
        stroke: COLOR.line,
      });
      s += t(x + slotW / 2, y + slotH + 16, String(i + 1), {
        anchor: 'middle',
        fill: COLOR.mute,
        size: 11,
      });
    }
    s += t(x0 + 4 * (slotW + gap) + 12, y + slotH / 2 + 5, verdict, {
      weight: 600,
      fill: verdictColor,
    });
    return s;
  };

  const chY = 24;
  const chW = 2 * slotW + gap;
  const body = `
${t(x0, chY - 8, '채널 A', { anchor: 'start', fill: COLOR.mute, size: 11 })}
${t(x0 + 2 * (slotW + gap), chY - 8, '채널 B', { anchor: 'start', fill: COLOR.mute, size: 11 })}
<line x1="${x0}" y1="${chY}" x2="${x0 + chW}" y2="${chY}" stroke="${COLOR.line}"/>
<line x1="${x0 + 2 * (slotW + gap)}" y1="${chY}" x2="${x0 + 2 * (slotW + gap) + chW}" y2="${chY}" stroke="${COLOR.line}"/>

${row(38, '1·2번에 두 장', [true, true, false, false], COLOR.over, '싱글로 돕니다', COLOR.over)}
${row(140, '2·4번에 두 장', [false, true, false, true], COLOR.fit, '듀얼 채널', COLOR.fit)}

${t(16, 248, '같은 두 장인데 꽂은 자리로 대역폭이 두 배 갈립니다.', { weight: 600 })}`;

  return figure(
    '같은 램 두 장이라도 한 채널에 몰아 꽂으면 싱글, 채널마다 하나씩이면 듀얼로 동작한다',
    W,
    262,
    body,
    '슬롯 번호는 통상 관례입니다. 내 보드의 지정 슬롯은 메인보드 설명서의 메모리 구성표가 기준입니다.'
  );
}

/**
 * Ollama 기본 컨텍스트를 넘긴 입력은 오류 없이 앞부분이 잘린다.
 * "앞부분을 까먹는" 증상의 정체를 한 그림으로 보여줍니다.
 */
function ctxTruncate() {
  const W = 640;
  const x0 = 16;
  const barW = 560;
  const barH = 40;
  const keep = 0.35; // 창에 남는 뒷부분 비율

  const cutX = x0 + barW * (1 - keep);
  const body = `
${t(x0, 22, '긴 문서를 넣으면 (기본 컨텍스트보다 큰 입력)', { weight: 600, size: 14 })}

${rect(x0, 38, barW * (1 - keep), barH, COLOR.soft, { stroke: COLOR.line })}
${rect(cutX, 38, barW * keep, barH, COLOR.fit)}
${t(x0 + (barW * (1 - keep)) / 2, 63, '앞부분 — 버려짐', { anchor: 'middle', fill: COLOR.mute, weight: 600 })}
${t(cutX + (barW * keep) / 2, 63, '모델이 보는 범위', { anchor: 'middle', fill: '#fff', weight: 600, size: 12 })}

<line x1="${cutX}" y1="30" x2="${cutX}" y2="100" stroke="${COLOR.line}" stroke-dasharray="4 3"/>
${t(cutX, 116, '← 여기 앞은 모델에게 전달되지 않습니다', { anchor: 'middle', fill: COLOR.mute, size: 12 })}

${t(x0, 148, '오류도, 화면 표시도 없습니다. 서버 로그에만 남습니다.', { weight: 600 })}
${t(x0, 168, '그래서 "모델이 앞부분을 까먹는" 증상으로 보입니다.', { fill: COLOR.mute, size: 12 })}`;

  return figure(
    '기본 컨텍스트를 넘긴 입력은 앞부분이 잘린 채 모델에 전달된다',
    W,
    182,
    body,
    '뒤쪽(질문에 가까운 쪽)이 남고 앞쪽이 버려집니다. num_ctx 를 늘리면 창이 넓어지는 대신 VRAM 이 듭니다.'
  );
}

/**
 * 해상도 다른 두 모니터 — 픽셀 좌표로 이어 붙여서 커서가 걸리는 구간이 생긴다.
 * monitor-mixed-resolution 의 핵심 개념. 물리 배치가 아니라 픽셀 기준이라는
 * 것을 두 사각형의 높이 차로 보여줍니다.
 */
function mixedResCursor() {
  const W = 640;
  const scale = 0.115; // 픽셀 → 화면 좌표
  const qhdH = 1440 * scale; // 165.6
  const fhdH = 1080 * scale; // 124.2
  const qhdW = 200;
  const fhdW = 150;
  const x0 = 60;
  const top = 40;
  const gapY = top + fhdH; // FHD 아래 = 벽 시작

  const body = `
${t(x0, 24, '윈도우가 보는 두 화면 (픽셀 기준, 상단 정렬)', { weight: 600, size: 14 })}

${rect(x0, top, qhdW, qhdH, COLOR.soft, { stroke: COLOR.line })}
${rect(x0 + qhdW + 4, top, fhdW, fhdH, COLOR.soft, { stroke: COLOR.line })}
${t(x0 + qhdW / 2, top + qhdH / 2, 'QHD', { anchor: 'middle', weight: 600 })}
${t(x0 + qhdW / 2, top + qhdH / 2 + 18, '세로 1440', { anchor: 'middle', fill: COLOR.mute, size: 11 })}
${t(x0 + qhdW + 4 + fhdW / 2, top + fhdH / 2, 'FHD', { anchor: 'middle', weight: 600 })}
${t(x0 + qhdW + 4 + fhdW / 2, top + fhdH / 2 + 18, '세로 1080', { anchor: 'middle', fill: COLOR.mute, size: 11 })}

<line x1="${x0 + qhdW - 30}" y1="${top + 40}" x2="${x0 + qhdW + 30}" y2="${top + 40}" stroke="${COLOR.fit}" stroke-width="2"/>
${t(x0 + qhdW + 36, top + 44, '← 여기는 통과', { fill: COLOR.fit, size: 12, weight: 600 })}

${rect(x0 + qhdW, gapY, 4, qhdH - fhdH, COLOR.over, { r: 0 })}
<line x1="${x0 + qhdW - 30}" y1="${gapY + (qhdH - fhdH) / 2}" x2="${x0 + qhdW - 6}" y2="${gapY + (qhdH - fhdH) / 2}" stroke="${COLOR.over}" stroke-width="2"/>
${t(x0 + qhdW + 12, gapY + (qhdH - fhdH) / 2 + 4, '← 이 구간은 벽 — 옆이 "없는 공간"입니다', { fill: COLOR.over, size: 12, weight: 600 })}

${t(x0, top + qhdH + 28, '아래쪽 360픽셀 구간에서는 커서가 오른쪽으로 못 넘어갑니다.', { weight: 600 })}
${t(x0, top + qhdH + 48, '배치를 가운데 정렬로 바꾸면 벽이 위아래로 나뉘어 체감이 줄어듭니다.', { fill: COLOR.mute, size: 12 })}`;

  return figure(
    '세로 픽셀이 다른 두 화면을 상단 정렬로 붙이면 아래쪽 차이 구간에서 커서가 막힌다',
    W,
    top + qhdH + 62,
    body,
    '윈도우는 물리 크기가 아니라 픽셀 수로 화면을 이어 붙입니다. 겹치지 않는 구간이 곧 벽입니다.'
  );
}

/**
 * 미니PC 세 급의 메모리 대역폭.
 * 같은 "미니PC" 이름 아래 급이 얼마나 벌어지는지 막대 길이로 보여줍니다.
 * 수치는 mini-pc-local-llm 본문의 계산값과 동일해야 합니다.
 */
function minipcBandwidth() {
  const W = 640;
  const rows = [
    // [이름, GB/s, 미니PC 급인가(참고 축이면 false)]
    ['RTX 5060 (VRAM · 참고)', 448, false],
    ['통합메모리 급 미니PC', 256, true],
    ['맥 M5 (참고)', 153, false],
    ['일반 미니PC (듀얼 채널)', 89.6, true],
    ['저가형 미니PC (싱글 채널)', 38.4, true],
  ];
  const max = 448;
  const barX = 216;
  const barW = 340;

  const body = `
${t(16, 22, '같은 "미니PC" 인데 대역폭은 급마다 이렇게 다릅니다', { weight: 600, size: 14 })}
${rows
  .map(([name, bw, isMinipc], i) => {
    const y = 40 + i * 30;
    const w = Math.max(3, (bw / max) * barW);
    return `${t(16, y + 15, name, { size: 12, fill: isMinipc ? COLOR.text : COLOR.mute })}
${
  isMinipc
    ? rect(barX, y + 3, w, 16, COLOR.accent, { r: 3 })
    : rect(barX, y + 3, w, 16, COLOR.soft, { r: 3, stroke: COLOR.line })
}
${t(barX + w + 8, y + 15, bw + ' GB/s', { size: 11, fill: COLOR.mute })}`;
  })
  .join('\n')}

${t(16, 202, '색칠된 막대가 미니PC 세 급 — 사양표의 램 규격에서 계산되는 값입니다.', { weight: 600 })}`;

  return figure(
    '미니PC 세 급의 메모리 대역폭 비교',
    W,
    216,
    body,
    '로컬 LLM 생성 속도는 이 막대 길이에 비례합니다. 급을 확인하고 사는 이유입니다.'
  );
}

/**
 * 순수 사인파 vs 유사(계단형) 사인파.
 * UPS 글의 ③ "요즘 파워에는 이게 걸립니다"를 그림 하나로 보여줍니다.
 * 파형은 개형(모양)만 정확하면 됩니다 — 축·수치를 넣지 않습니다.
 */
function upsSinewave() {
  const W = 640;
  const H = 190;
  const panelW = 280;
  const midY = 108;
  const amp = 40;

  // 사인 곡선을 점으로 찍어 폴리라인으로 그립니다.
  const sinePts = [];
  for (let i = 0; i <= 48; i++) {
    const x = 24 + (i / 48) * (panelW - 48);
    const y = midY - amp * Math.sin((i / 48) * Math.PI * 2);
    sinePts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  // 계단형: 같은 한 주기를 수평 구간 + 수직 점프로 흉내 냅니다.
  const sx = 336;
  const stepLevels = [0, -1, -1, 0, 1, 1, 0]; // -1 = 위(마이너스 y), 1 = 아래
  const stepW = (panelW - 48) / stepLevels.length;
  let stepPath = `M ${sx + 24} ${midY}`;
  stepLevels.forEach((lv, i) => {
    const y = midY + lv * amp;
    const x0 = sx + 24 + i * stepW;
    stepPath += ` L ${x0.toFixed(1)} ${y} L ${(x0 + stepW).toFixed(1)} ${y}`;
  });
  stepPath += ` L ${(sx + 24 + stepLevels.length * stepW).toFixed(1)} ${midY}`;

  const body = `
${t(16, 22, '배터리 모드에서 UPS 가 내보내는 전기의 모양', { weight: 600, size: 14 })}
${rect(16, 34, panelW, 128, COLOR.soft, { r: 6, stroke: COLOR.line })}
${rect(sx, 34, panelW, 128, COLOR.soft, { r: 6, stroke: COLOR.line })}
<line x1="24" y1="${midY}" x2="${16 + panelW - 8}" y2="${midY}" stroke="${COLOR.line}" stroke-dasharray="3 3"/>
<line x1="${sx + 8}" y1="${midY}" x2="${sx + panelW - 8}" y2="${midY}" stroke="${COLOR.line}" stroke-dasharray="3 3"/>
<polyline points="${sinePts.join(' ')}" fill="none" stroke="${COLOR.fit}" stroke-width="2.5"/>
<path d="${stepPath}" fill="none" stroke="${COLOR.over}" stroke-width="2.5"/>
${t(16 + panelW / 2, 52, '순수 사인파', { weight: 600, anchor: 'middle' })}
${t(sx + panelW / 2, 52, '유사(계단형) 사인파', { weight: 600, anchor: 'middle' })}
${t(16 + panelW / 2, 180, '가정용 전기와 같은 모양', { size: 11, fill: COLOR.mute, anchor: 'middle' })}
${t(sx + panelW / 2, 180, '저가형 — 액티브 PFC 파워와 궁합 문제 보고', { size: 11, fill: COLOR.mute, anchor: 'middle' })}`;

  return figure(
    '순수 사인파와 유사 사인파 비교',
    W,
    H,
    body,
    '컴퓨터용이라면 "순수 사인파" 표기를 확인하세요. 요즘 파워(액티브 PFC)는 계단형 전기에서 꺼지거나 소음이 나는 사례가 보고됩니다.'
  );
}

/**
 * 모니터 KVM — 허브의 주인이 화면 입력과 함께 바뀌는 구조.
 * 실선 = 지금 연결된 쪽, 점선 = 대기 쪽.
 */
function kvmSwitch() {
  const W = 640;
  const H = 210;

  const box = (x, y, w, h, label, sub, active) => `
${rect(x, y, w, h, active ? COLOR.soft : 'none', { r: 6, stroke: active ? COLOR.accent : COLOR.line })}
${t(x + w / 2, y + 22, label, { weight: 600, anchor: 'middle', fill: active ? COLOR.text : COLOR.mute })}
${sub ? t(x + w / 2, y + 40, sub, { size: 11, fill: COLOR.mute, anchor: 'middle' }) : ''}`;

  const body = `
${t(16, 22, 'KVM — 허브의 주인을 화면 입력과 함께 바꿉니다', { weight: 600, size: 14 })}
${box(16, 76, 150, 52, '키보드 · 마우스', '한 세트뿐', true)}
${box(236, 64, 168, 76, '모니터', '화면 + USB 허브', true)}
${box(470, 44, 154, 52, '① 데스크톱', 'DP + USB-B', true)}
${box(470, 128, 154, 52, '② 회사 노트북', 'USB-C 하나', false)}
<path d="M166 102 L236 102" stroke="${COLOR.accent}" stroke-width="2.5"/>
<path d="M404 88 L470 74" stroke="${COLOR.accent}" stroke-width="2.5"/>
<path d="M404 118 L470 150" stroke="${COLOR.line}" stroke-width="2" stroke-dasharray="5 4"/>
${t(320, 168, '입력을 ②로 바꾸면 키보드·마우스도 ②로 따라갑니다', { size: 12, fill: COLOR.mute, anchor: 'middle' })}
${t(320, 196, '실선 = 지금 연결 · 점선 = 대기', { size: 11, fill: COLOR.mute, anchor: 'middle' })}`;

  return figure(
    'KVM 전환 구조',
    W,
    H,
    body,
    '컴퓨터에는 아무것도 설치하지 않습니다 — 모니터가 장치를 바꿔 꽂아주는 것과 같습니다.'
  );
}

/**
 * 크로마 서브샘플링 — 4:4:4 는 픽셀마다 색 정보, 4:2:0 은 2×2 가 나눠 씀.
 * 체커 무늬(선명)와 2×2 덩어리(뭉개짐)의 대비가 그림의 전부입니다.
 */
function chromaSubsampling() {
  const W = 640;
  const H = 236;
  const cell = 30;
  const n = 4; // 4×4 픽셀
  const grid = (gx, gy, blockSize) => {
    const out = [];
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        // blockSize=1 이면 픽셀마다, 2면 2×2 덩어리로 색을 정합니다
        const br = Math.floor(r / blockSize);
        const bc = Math.floor(c / blockSize);
        const fill = (br + bc) % 2 ? COLOR.accent : COLOR.soft;
        out.push(rect(gx + c * cell, gy + r * cell, cell - 2, cell - 2, fill, { r: 2, stroke: COLOR.line }));
      }
    return out.join('\n');
  };

  const body = `
${t(16, 22, '색 정보를 픽셀마다 갖느냐, 2×2 가 나눠 쓰느냐', { weight: 600, size: 14 })}
${t(90, 52, '4:4:4 — 모니터 방식', { weight: 600 })}
${grid(60, 64, 1)}
${t(90, 212, '색 경계가 픽셀 단위로 섭니다', { size: 11, fill: COLOR.mute })}
${t(390, 52, '4:2:0 — TV 기본값', { weight: 600 })}
${grid(380, 64, 2)}
${t(390, 212, '경계가 2×2 로 뭉개집니다 — 색 글자가 번지는 이유', { size: 11, fill: COLOR.mute })}`;

  return figure(
    '크로마 서브샘플링 4:4:4 와 4:2:0 비교',
    W,
    H,
    body,
    '영상에서는 눈치채기 어렵지만, 구문 강조로 색 글자가 가득한 코딩 화면에서는 그대로 보입니다.'
  );
}

function langDriftThree() {
  const W = 640;
  let b = '';
  b += t(24, 24, '한국어로 물었는데 영어로 — 언제 바뀌는지가 원인을 가릅니다', { weight: 600, size: 12.5 });
  const cards = [
    ['처음부터 매번', '① 모델이 영어 쪽으로 기움', '영어 위주로 배운 계열', '→ 한국어에 강한 계열로'],
    ['코드·용어 섞일 때만', '② 작은 모델이 못 버팀', '지시를 지키는 힘이 약함', '→ 시스템 프롬프트 · 한 체급 위'],
    ['길어진 뒤부터', '③ "한국어로" 지시가 잘림', '컨텍스트를 넘은 앞부분 삭제', '→ 시스템 프롬프트 · 새 대화'],
  ];
  cards.forEach((c, i) => {
    const x = 24 + i * 200;
    b += rect(x, 40, 188, 112, COLOR.soft, { r: 6, stroke: COLOR.line });
    b += rect(x, 40, 188, 24, i === 2 ? COLOR.over : COLOR.accent, { r: 6 });
    b += t(x + 94, 56, c[0], { size: 9, weight: 700, fill: '#fff', anchor: 'middle' });
    b += t(x + 12, 84, c[1], { size: 9, weight: 700, fill: COLOR.text });
    b += t(x + 12, 104, c[2], { size: 8.2, fill: COLOR.mute });
    b += t(x + 12, 136, c[3], { size: 8.4, weight: 700, fill: COLOR.fit });
  });
  // 잘림 모식도
  b += t(24, 178, '③의 모습 — 대화가 컨텍스트 길이를 넘으면 오래된 메시지부터 밀려남', { size: 8.6, weight: 700, fill: COLOR.text });
  const msgs = ['"한국어로 답해"', '질문1', '답1', '질문2', '답2', '질문3'];
  msgs.forEach((m, i) => {
    const x = 24 + i * 76;
    const cut = i === 0;
    b += rect(x, 188, 70, 22, cut ? COLOR.soft : COLOR.fit, { r: 3, stroke: cut ? COLOR.over : COLOR.line });
    b += t(x + 35, 203, m, { size: 7.6, weight: 700, fill: cut ? COLOR.over : '#fff', anchor: 'middle' });
  });
  b += rect(100, 184, 380, 30, 'none', { r: 4, stroke: COLOR.accent });
  b += t(490, 203, '← 기억하는 범위', { size: 8, fill: COLOR.accent });
  b += t(24, 232, '첫 메시지의 지시는 범위 밖으로 잘려 나감 → 지시는 대화가 아니라 시스템 프롬프트(맨 앞에 따로 붙는 칸)에', { size: 7.8, fill: COLOR.mute });
  return figure(
    '영어로 답하는 세 갈래',
    W, 248, b,
    '한국어로 물었는데 영어로 답하는 증상은 언제 바뀌는지로 원인이 갈립니다. 처음부터 매번이면 영어 위주로 배운 모델이라 한국어에 강한 계열로 바꾸고, 코드나 전문 용어가 섞일 때만이면 작은 모델이 지시를 못 버티는 것이라 지시를 시스템 프롬프트로 고정하거나 한 체급 올립니다. 잘 하다가 대화가 길어진 뒤부터라면 컨텍스트 길이를 넘은 앞부분이 잘리면서 처음 준 한국어 지시가 사라진 것이라, 지시를 시스템 프롬프트에 두고 새 대화로 시작합니다.'
  );
}

export const figures = {
  'vram-overflow': vramOverflow,
  'memory-parts': memoryParts,
  'ram-vs-vram': ramVsVram,
  'bandwidth': bandwidthLadder,
  'cpu-vs-gpu-bandwidth': cpuVsGpuBandwidth,
  'resolution-area': resolutionArea,
  'ollama-flow': ollamaFlow,
  'pivot-lines': pivotLines,
  'usb-c-lanes': usbcLanes,
  'pixel-scaling': pixelScaling,
  'dual-channel-slots': dualChannelSlots,
  'ctx-truncate': ctxTruncate,
  'mixed-res-cursor': mixedResCursor,
  'minipc-bandwidth': minipcBandwidth,
  'ups-sinewave': upsSinewave,
  'kvm-switch': kvmSwitch,
  'chroma-subsampling': chromaSubsampling,
  'weak-link-chain': weakLinkChain,
  'mesh-backhaul': meshBackhaul,
  'lan-panel-layout': lanPanelLayout,
  'wifi-gates': wifiGates,
  'nas-share': nasShare,
  'cooler-fan-noise': coolerFanNoise,
  'ssd-cache-shrink': ssdCacheShrink,
  'ram-flex-mode': ramFlexMode,
  'psu-modular-types': psuModularTypes,
  'wifi-jitter': wifiJitter,
  'cpu-gpu-relay': cpuGpuRelay,
  'tablet-os-wall': tabletOsWall,
  'noise-vs-load': noiseVsLoad,
  'partition-one-disk': partitionOneDisk,
  'blur-vs-lag': blurVsLag,
  'ram-pressure': ramPressure,
  'temp-behavior': tempBehavior,
  'frame-pacing': framePacing,
  'swap-diagnosis': swapDiagnosis,
  'spill-first-aid': spillFirstAid,
  'retention-timeline': retentionTimeline,
  'shutdown-shape': shutdownShape,
  'boot-relay': bootRelay,
  'mouse-capture': mouseCapture,
  'power-budget': powerBudget,
  'key-matrix': keyMatrix,
  'slow-responder': slowResponder,
  'site-layers': siteLayers,
  'uptime-illusion': uptimeIllusion,
  'bt-profiles': btProfiles,
  'case-orientation': caseOrientation,
  'mixed-refresh': mixedRefresh,
  'strip-budget': stripBudget,
  'band-trap': bandTrap,
  'heat-flow': heatFlow,
  'component-clocks': componentClocks,
  'shock-two-paths': shockTwoPaths,
  'reboot-trend': rebootTrend,
  'fan-interpreter': fanInterpreter,
  'cleaning-ladder': cleaningLadder,
  'monitor-three-ends': monitorThreeEnds,
  'tearing-split': tearingSplit,
  'storage-two-culprits': storageTwoCulprits,
  'hub-power-split': hubPowerSplit,
  'router-three-jobs': routerThreeJobs,
  'update-two-phases': updateTwoPhases,
  'clock-three-shapes': clockThreeShapes,
  'off-on-fork': offOnFork,
  'triple-check-funnel': tripleCheckFunnel,
  'bed-intake-block': bedIntakeBlock,
  'signal-path-suspects': signalPathSuspects,
  'game-issue-family': gameIssueFamily,
  'switch-chattering': switchChattering,
  'screen-mode-stage': screenModeStage,
  'boot-three-segments': bootThreeSegments,
  'recording-pipeline': recordingPipeline,
  'disconnect-two-cuts': disconnectTwoCuts,
  'refresh-path-gate': refreshPathGate,
  'power-path-ladder': powerPathLadder,
  'wake-rollcall': wakeRollcall,
  'ping-spike-zones': pingSpikeZones,
  'ram-detect-fork': ramDetectFork,
  'cursor-three-motions': cursorThreeMotions,
  'usb-visibility-ladder': usbVisibilityLadder,
  'echo-direction': echoDirection,
  'gpu-detect-depth': gpuDetectDepth,
  'wifi-elimination': wifiElimination,
  'write-cache-tradeoff': writeCacheTradeoff,
  'bios-lost-road': biosLostRoad,
  'wrong-monitor-handles': wrongMonitorHandles,
  'cursor-alive-clue': cursorAliveClue,
  'reuse-moving-tiers': reuseMovingTiers,
  'icons-three-forks': iconsThreeForks,
  'front-usb-path': frontUsbPath,
  'coil-whine-signature': coilWhineSignature,
  'sound-fingerprint': soundFingerprint,
  'focus-thief': focusThief,
  'cold-boot-ladder': coldBootLadder,
  'gamepad-two-languages': gamepadTwoLanguages,
  'led-blink-rhythm': ledBlinkRhythm,
  'hdr-guest-stage': hdrGuestStage,
  'app-audio-ledger': appAudioLedger,
  'debug-led-relay': debugLedRelay,
  'blackout-two-lanes': blackoutTwoLanes,
  'bandwidth-lanes': bandwidthLanes,
  'click-dead-fork': clickDeadFork,
  'zero-fan-threshold': zeroFanThreshold,
  'busy-cursor-loop': busyCursorLoop,
  'migrate-vs-clean': migrateVsClean,
  'fan-report-fork': fanReportFork,
  'boot-fan-rollcall': bootFanRollcall,
  'wake-signal-sources': wakeSignalSources,
  'pop-moment-map': popMomentMap,
  'monitor-whine-probe': monitorWhineProbe,
  'shutdown-stall-ladder': shutdownStallLadder,
  'click-when-where': clickWhenWhere,
  'beep-pattern-read': beepPatternRead,
  'phone-rf-leak': phoneRfLeak,
  'wireless-lag-ladder': wirelessLagLadder,
  'touch-vs-sensor': touchVsSensor,
  'resonance-two-culprits': resonanceTwoCulprits,
  'shine-two-kinds': shineTwoKinds,
  'keyboard-face-two-kinds': keyboardFaceTwoKinds,
  'palmrest-three-wears': palmrestThreeWears,
  'wobble-lever': wobbleLever,
  'sag-cantilever': sagCantilever,
  'bag-sleep-depth': bagSleepDepth,
  'smell-order-fork': smellOrderFork,
  'yellow-sudden-slow': yellowSuddenSlow,
  'stabilizer-wire': stabilizerWire,
  'wheel-always-sometimes': wheelAlwaysSometimes,
  'charger-watt-budget': chargerWattBudget,
  'power-cut-ladder': powerCutLadder,
  'router-reboot-rule': routerRebootRule,
  'case-panel-probe': casePanelProbe,
  'one-fan-triage': oneFanTriage,
  'psu-signal-clock': psuSignalClock,
  'fan-led-two-wires': fanLedTwoWires,
  'dust-signal-three': dustSignalThree,
  'moving-weak-spot': movingWeakSpot,
  'paste-where-matters': pasteWhereMatters,
  'screw-stop-vs-force': screwStopVsForce,
  'fan-direction-check': fanDirectionCheck,
  'psu-check-order': psuCheckOrder,
  'boost-vs-sustained': boostVsSustained,
  'tbw-which-first': tbwWhichFirst,
  'fan-curve-floor': fanCurveFloor,
  'psu-loss-hours': psuLossHours,
  'm2-shape-vs-lane': m2ShapeVsLane,
  'monitor-three-states': monitorThreeStates,
  'quant-fit-16gb': quantFit16gb,
  'ram-notch-key': ramNotchKey,
  'ram-overflow-16': ramOverflow16,
  'hub-under-router': hubUnderRouter,
  'xmp-off-on': xmpOffOn,
  'psu-cap-ceiling': psuCapCeiling,
  'evening-in-out': eveningInOut,
  'mist-vs-vapor': mistVsVapor,
  'desk-top-or-under': deskTopOrUnder,
  'router-three-limits': routerThreeLimits,
  'clamshell-airflow': clamshellAirflow,
  'ram-two-lanes': ramTwoLanes,
  'ssd-label-vs-windows': ssdLabelVsWindows,
  'usbc-hub-chain': usbcHubChain,
  'speed-units-gates': speedUnitsGates,
  'dedicated-vs-shared': dedicatedVsShared,
  'battery-hours-60wh': batteryHours60wh,
  'screen-line-where': screenLineWhere,
  'always-on-decide': alwaysOnDecide,
  'arm-load-window': armLoadWindow,
  'model-load-external': modelLoadExternal,
  'game-load-timeline': gameLoadTimeline,
  'sleep-window-evac': sleepWindowEvac,
  'laptop-code-lines': laptopCodeLines,
  'lifespan-reset-or-not': lifespanResetOrNot,
  'ssd-heat-short-vs-long': ssdHeatShortVsLong,
  'ram-heatsink-airflow': ramHeatsinkAirflow,
  'used-gpu-load-curve': usedGpuLoadCurve,
  'last-year-laptop-flow': lastYearLaptopFlow,
  'usb-port-power-class': usbPortPowerClass,
  'glare-matte-reflect': glareMatteReflect,
  'turn-off-two-paths': turnOffTwoPaths,
  'mini-pc-heat-verdict': miniPcHeatVerdict,
  'dev-ssd-priority': devSsdPriority,
  'wsl-vs-dualboot': wslVsDualboot,
  'igpu-dual-gates': igpuDualGates,
  'hotspot-background-eaters': hotspotBackgroundEaters,
  'tablet-signal-path': tabletSignalPath,
  'old-laptop-triage': oldLaptopTriage,
  'dual-vs-single-lines': dualVsSingleLines,
  'audio-noise-path': audioNoisePath,
  'gpu-effective-length': gpuEffectiveLength,
  'resolution-two-sources': resolutionTwoSources,
  'color-diff-triage': colorDiffTriage,
  'weakest-link-25g': weakestLink25g,
  'swap-homework': swapHomework,
  'refresh-where-it-works': refreshWhereItWorks,
  'backup-321': backup321,
  'aquarium-vs-mesh': aquariumVsMesh,
  'stacked-gaze': stackedGaze,
  'case-size-gates': caseSizeGates,
  'f-model-flow': fModelFlow,
  'fan-hub-decision': fanHubDecision,
  'second-screen-load': secondScreenLoad,
  'coding-static-areas': codingStaticAreas,
  'cooler-direction': coolerDirection,
  'barebone-pieces': barebonePieces,
  'curve-edge-distance': curveEdgeDistance,
  'mini-vs-laptop-flow': miniVsLaptopFlow,
  'bottom-intake-path': bottomIntakePath,
  'case-dust-factors': caseDustFactors,
  'used-laptop-checkable': usedLaptopCheckable,
  'stock-fan-decision': stockFanDecision,
  'laptop-ram-sticks': laptopRamSticks,
  'thermal-pad-flow': thermalPadFlow,
  'ram-64-decision': ram64Decision,
  'wsl-ram-split': wslRamSplit,
  'usb-fs-choice': usbFsChoice,
  'laptop-ram-solder': laptopRamSolder,
  'battery-swell-steps': batterySwellSteps,
  'bt-missing-layers': btMissingLayers,
  'minipc-game-weight': minipcGameWeight,
  'nas-what-you-buy': nasWhatYouBuy,
  'cursor-gone-split': cursorGoneSplit,
  'minipc-dev-fit': minipcDevFit,
  'typing-delete-split': typingDeleteSplit,
  'dev-cpu-priority': devCpuPriority,
  'webdev-ram-ladder': webdevRamLadder,
  'gaming-laptop-fork': gamingLaptopFork,
  'android-ram-ladder': androidRamLadder,
  'stuck-modifier-map': stuckModifierMap,
  'ai-tool-where-work': aiToolWhereWork,
  'keyboard-beep-map': keyboardBeepMap,
  'drag-stuck-split': dragStuckSplit,
  'cursor-trail-split': cursorTrailSplit,
  'scroll-fast-split': scrollFastSplit,
  'dev-laptop-order': devLaptopOrder,
  'ollama-vram-ladder': ollamaVramLadder,
  'docker-ram-ladder': dockerRamLadder,
  'snap-edge-map': snapEdgeMap,
  'laptop-gpu-vram-gap': laptopGpuVramGap,
  'notif-missing-flow': notifMissingFlow,
  'search-typing-split': searchTypingSplit,
  'right-click-map': rightClickMap,
  'radeon-llm-fork': radeonLlmFork,
  'wheel-autoscroll-split': wheelAutoscrollSplit,
  'taskbar-stuck-triage': taskbarStuckTriage,
  'lang-drift-three': langDriftThree,
  'dns-lookup-vs-transfer': dnsLookupVsTransfer,
};

/**
 * 블루투스의 두 모드 — 음악 모드(고음질, 듣기만)와 통화 모드(저음질, 마이크 포함).
 * bluetooth-earbuds-stutter 갈래 ④ "고장이 아니라 표준 동작" 고정.
 */
function btProfiles() {
  const W = 640;
  const y0 = 56;
  const bh = 96;
  const bw = 272;

  const lane = (x, title, color, lines, note) => {
    let s = '';
    s += rect(x, y0, bw, bh, 'none', { stroke: color, r: 8 });
    s += t(x + bw / 2, y0 - 10, title, { anchor: 'middle', size: 12.5, weight: 600, fill: color });
    lines.forEach((L, i) => {
      s += t(x + 16, y0 + 26 + i * 22, L, { size: 11.5 });
    });
    s += t(x + bw / 2, y0 + bh + 20, note, { anchor: 'middle', size: 11, fill: COLOR.mute });
    return s;
  };

  let body = '';
  body += t(16, 22, '블루투스 이어폰의 두 모드 — 마이크를 켜는 순간 차선이 바뀝니다', { weight: 600, size: 13.5 });

  body += lane(30, '음악 모드 (듣기 전용)', COLOR.fit,
    ['소리: 고음질 ♪♪♪', '마이크: 없음', '유튜브·음악 감상이 이 차선'],
    '평소의 그 좋은 소리');
  body += lane(338, '통화 모드 (듣기+마이크)', COLOR.over,
    ['소리: 전화기 음질 ♪', '마이크: 켜짐 🎙', '회의·게임 보이스가 이 차선'],
    '고장이 아니라 표준 동작');

  // 전환 화살표
  const midY = y0 + bh / 2;
  body += `<line x1="${30 + bw + 8}" y1="${midY - 8}" x2="${338 - 8}" y2="${midY - 8}" stroke="${COLOR.mute}" stroke-width="2"/>`;
  body += `<polygon points="${338 - 8},${midY - 12} ${338 - 1},${midY - 8} ${338 - 8},${midY - 4}" fill="${COLOR.mute}"/>`;
  body += t((30 + bw + 338) / 2, midY - 16, '마이크 사용 시작', { anchor: 'middle', size: 10.5, fill: COLOR.mute });

  return figure(
    '블루투스 음악 모드와 통화 모드 — 마이크를 쓰는 순간 고음질 차선에서 전화기 음질 차선으로 옮겨 타는 구조',
    W,
    206,
    body,
    '회의 음질이 중요하면 소리는 블루투스로 듣되 마이크만 유선·내장으로 받는 조합이 실용적인 우회입니다.'
  );
}

/**
 * 빠른 시작 착시 — "종료"해도 작동 시간이 리셋되지 않는 타임라인.
 * pc-slow-until-reboot 판정 ① 고정.
 */
function uptimeIllusion() {
  const W = 640;
  const x0 = 60;
  const lineW = 520;
  const y1 = 66;   // 위: 종료만 반복
  const y2 = 150;  // 아래: 다시 시작
  const days = ['월', '화', '수', '목', '금'];

  const axis = (y) => `<line x1="${x0}" y1="${y}" x2="${x0 + lineW}" y2="${y}" stroke="${COLOR.line}" stroke-width="2"/>`;
  const dayTicks = (y) => days.map((d, i) => {
    const x = x0 + (i + 0.5) * (lineW / days.length);
    return t(x, y + 18, d, { anchor: 'middle', size: 11, fill: COLOR.mute });
  }).join('');

  let body = '';
  body += t(16, 22, '매일 끄는데 왜 느려지나 — "종료"와 "다시 시작"은 다른 버튼입니다', { weight: 600, size: 13.5 });

  // 위: 빠른 시작 종료 — uptime 계속 증가 (두꺼워지는 바)
  body += t(x0, y1 - 26, '매일 "시스템 종료" (빠른 시작 켜짐)', { size: 12, weight: 600, fill: COLOR.over });
  body += axis(y1);
  for (let i = 0; i < days.length; i++) {
    const x = x0 + (i + 0.5) * (lineW / days.length);
    const h = 8 + i * 5;
    body += rect(x - 16, y1 - h - 4, 32, h, COLOR.over, { r: 3 });
    body += t(x + 26, y1 - 8, '⏻', { size: 10, fill: COLOR.mute });
  }
  body += dayTicks(y1);
  body += t(x0 + lineW, y1 - 26, '작동 시간·누적이 계속 쌓임 →', { anchor: 'end', size: 11, fill: COLOR.over });

  // 아래: 다시 시작 — 리셋
  body += t(x0, y2 - 26, '수요일에 "다시 시작" 한 번', { size: 12, weight: 600, fill: COLOR.fit });
  body += axis(y2);
  for (let i = 0; i < days.length; i++) {
    const x = x0 + (i + 0.5) * (lineW / days.length);
    const h = i < 2 ? 8 + i * 5 : 8 + (i - 2) * 5;
    const isReset = i === 2;
    body += rect(x - 16, y2 - h - 4, 32, h, isReset ? COLOR.fit : COLOR.soft, { stroke: isReset ? 'none' : COLOR.line, r: 3 });
    if (isReset) body += t(x, y2 - h - 10, '↺ 리셋', { anchor: 'middle', size: 10.5, weight: 600, fill: COLOR.fit });
  }
  body += dayTicks(y2);

  return figure(
    '빠른 시작 착시 타임라인 — 매일 종료해도 누적이 쌓이고, 다시 시작 한 번이 진짜 리셋인 두 줄 비교',
    W,
    192,
    body,
    '작업 관리자 성능 탭의 "작동 시간"이 이 착시를 확인하는 계기판입니다.'
  );
}

/**
 * 특정 사이트만 안 열릴 때 — 4개 층과 층을 가르는 격리 도구.
 * website-not-loading 의 "두 번의 맞바꾸기" 구조 고정.
 */
function siteLayers() {
  const W = 640;
  const x0 = 40;
  const bw = 330;
  const bh = 40;
  const gap = 14;
  const y0 = 44;

  const layers = [
    ['브라우저', '확장 프로그램 · 캐시', '다른 브라우저로 열어 본다'],
    ['이 컴퓨터', '보안 프로그램 · DNS 캐시', '폰(같은 와이파이)으로 열어 본다'],
    ['집 회선·공유기', '재부팅 · DNS · 차단', '폰의 와이파이를 끄고 데이터로 열어 본다'],
    ['사이트 자체', '서버 장애 — 내 잘못 아님', '어디서도 안 열리면 여기'],
  ];

  let body = '';
  body += t(16, 22, '문제는 네 개 층 중 하나에 삽니다 — 격리 한 번마다 층 하나가 갈립니다', { weight: 600, size: 13.5 });

  layers.forEach((L, i) => {
    const y = y0 + i * (bh + gap);
    const last = i === layers.length - 1;
    body += rect(x0, y, bw, bh, last ? COLOR.soft : 'none', { stroke: last ? COLOR.accent : COLOR.line, r: 6 });
    body += t(x0 + 12, y + 17, L[0], { size: 12.5, weight: 600 });
    body += t(x0 + 12, y + 33, L[1], { size: 10.5, fill: COLOR.mute });
    // 격리 도구 라벨
    body += `<line x1="${x0 + bw + 10}" y1="${y + bh / 2}" x2="${x0 + bw + 26}" y2="${y + bh / 2}" stroke="${COLOR.fit}" stroke-width="2"/>`;
    body += t(x0 + bw + 32, y + bh / 2 + 4, '✂ ' + L[2], { size: 10.5, fill: COLOR.fit });
    if (!last) {
      body += `<line x1="${x0 + 24}" y1="${y + bh}" x2="${x0 + 24}" y2="${y + bh + gap}" stroke="${COLOR.mute}" stroke-width="1.5" stroke-dasharray="3 3"/>`;
    }
  });

  return figure(
    '4층 격리 — 브라우저·컴퓨터·집 회선·사이트 자체를 다른 브라우저와 폰(와이파이/데이터)으로 잘라 나가는 그림',
    W,
    y0 + 4 * (bh + gap) + 8,
    body,
    '세 번의 시도(다른 브라우저 → 폰 와이파이 → 폰 데이터)로 어느 층인지가 정해집니다.'
  );
}

/**
 * 느린 응답자를 모두가 기다린다 — 손상 디스크의 재시도가 시스템 체감을 멈추는 구조.
 * external-hdd-freeze 갈래 ① 고정.
 */
function slowResponder() {
  const W = 640;
  const diskX = 60;
  const diskY = 78;
  const diskW = 120;
  const diskH = 74;

  let body = '';
  body += t(16, 22, '컴퓨터가 느려진 게 아니라 — 한 명의 느린 응답자를 모두가 기다리는 중입니다', { weight: 600, size: 13.5 });

  // 디스크 (느린 응답자)
  body += rect(diskX, diskY, diskW, diskH, COLOR.soft, { stroke: COLOR.over, r: 8 });
  body += t(diskX + diskW / 2, diskY + 28, '외장하드', { anchor: 'middle', size: 13, weight: 600 });
  body += t(diskX + diskW / 2, diskY + 50, '읽기 재시도 ⟳⟳⟳', { anchor: 'middle', size: 11, fill: COLOR.over });
  body += t(diskX + diskW / 2, diskY + diskH + 18, '손상 구간에서 응답을 못 냄', { anchor: 'middle', size: 11, fill: COLOR.mute });

  // 기다리는 쪽
  const waiters = ['탐색기 (하얗게 멈춤)', '파일 열던 앱', '저장 대화상자'];
  const wx = 330;
  waiters.forEach((name, i) => {
    const wy = 56 + i * 46;
    body += rect(wx, wy, 250, 34, 'none', { stroke: COLOR.line, r: 6 });
    body += t(wx + 12, wy + 22, '⌛ ' + name, { size: 12 });
    // 대기 화살표 (waiters -> disk)
    const ay = wy + 17;
    body += `<line x1="${wx - 8}" y1="${ay}" x2="${diskX + diskW + 14}" y2="${diskY + diskH / 2}" stroke="${COLOR.mute}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  });
  body += t(wx, 56 + 3 * 46 + 10, '응답이 올 때까지 줄줄이 대기 — 뽑으면 즉시 멀쩡해지는 이유', { size: 11, fill: COLOR.mute });

  return figure(
    '느린 응답자 구조 — 손상 구간을 재시도하는 외장하드 하나를 탐색기와 앱들이 줄줄이 기다리는 그림',
    W,
    226,
    body,
    '그래서 이 증상의 처방은 컴퓨터가 아니라 디스크 쪽 — 그리고 중요 데이터라면 진단보다 복사가 먼저입니다.'
  );
}

/**
 * 키보드 매트릭스 — 한 라인이 죽으면 흩어진 키들이 같이 죽는다.
 * keyboard-some-keys-dead 의 "죽은 키 배치가 단서" 구조 고정.
 */
function keyMatrix() {
  const W = 640;
  const cols = 10;
  const rows = 4;
  const kw = 44;
  const kh = 30;
  const gx = 10;
  const gy = 10;
  const x0 = 60;
  const y0 = 56;
  const deadLine = 2; // 죽은 세로 라인 index
  const deadLine2 = 6;

  let body = '';
  body += t(16, 22, '키보드는 격자 배선입니다 — 라인 하나가 죽으면 그 라인의 키들이 같이 죽습니다', { weight: 600, size: 13.5 });

  // 세로 라인 (배선) 표시
  for (let c = 0; c < cols; c++) {
    const lx = x0 + c * (kw + gx) + kw / 2;
    const dead = c === deadLine || c === deadLine2;
    body += `<line x1="${lx}" y1="${y0 - 12}" x2="${lx}" y2="${y0 + rows * (kh + gy) - gy + 12}" stroke="${dead ? COLOR.over : COLOR.line}" stroke-width="${dead ? 3 : 1.5}"${dead ? ' stroke-dasharray="5 4"' : ''}/>`;
  }
  body += t(x0 + deadLine * (kw + gx) + kw / 2, y0 - 20, '✕ 죽은 라인', { anchor: 'middle', size: 11, weight: 600, fill: COLOR.over });
  body += t(x0 + deadLine2 * (kw + gx) + kw / 2, y0 - 20, '✕', { anchor: 'middle', size: 11, weight: 600, fill: COLOR.over });

  // 키들
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const kx = x0 + c * (kw + gx);
      const ky = y0 + r * (kh + gy);
      const dead = c === deadLine || c === deadLine2;
      body += rect(kx, ky, kw, kh, dead ? COLOR.over : COLOR.soft, { stroke: dead ? 'none' : COLOR.line, r: 5 });
      if (dead) body += t(kx + kw / 2, ky + kh / 2 + 4, '✕', { anchor: 'middle', size: 11, fill: '#fff' });
    }
  }

  const noteY = y0 + rows * (kh + gy) + 22;
  body += t(x0, noteY, '자판 위에서는 흩어져 보여도, 배선으로는 한 줄의 이웃들입니다 — 이 패턴이면 청소가 아니라 회로 갈래입니다', { size: 11.5, fill: COLOR.mute });

  return figure(
    '키보드 매트릭스 배선 — 죽은 라인 두 개에 물린 키들이 자판 곳곳에서 한꺼번에 침묵하는 그림',
    W,
    250,
    body,
    '어느 키가 어느 라인에 물렸는지는 제품마다 달라서, "흩어진 여러 키 동시 사망"이라는 패턴 자체가 단서입니다.'
  );
}

/**
 * 노트북 성능 = 전력 예산 — 전원 상황별 예산 막대.
 * laptop-slow-on-battery 의 "한 축으로 양방향 설명" 구조 고정.
 */
function powerBudget() {
  const W = 640;
  const x0 = 170;
  const maxW = 420;
  const rowH = 34;
  const gap = 18;
  const y0 = 52;

  const row = (i, label, frac, color, note, dashed) => {
    const y = y0 + i * (rowH + gap);
    let s = '';
    s += t(x0 - 12, y + rowH / 2 + 5, label, { anchor: 'end', size: 12, weight: 600 });
    s += rect(x0, y, maxW, rowH, 'none', { stroke: COLOR.line, r: 6 });
    if (dashed) {
      s += `<rect x="${x0}" y="${y}" width="${maxW * frac}" height="${rowH}" rx="6" fill="${color}" opacity="0.45"/>`;
      s += `<line x1="${x0 + maxW * frac}" y1="${y + 3}" x2="${x0 + maxW * frac}" y2="${y + rowH - 3}" stroke="${color}" stroke-width="3" stroke-dasharray="4 4"/>`;
    } else {
      s += rect(x0, y, maxW * frac, rowH, color, { r: 6 });
    }
    s += t(x0 + maxW + 10, y + rowH / 2 + 5, note, { size: 11, fill: COLOR.mute });
    return s;
  };

  let body = '';
  body += t(16, 22, '같은 노트북, 다른 전력 예산 — 예산이 속도를 정합니다', { weight: 600, size: 14 });
  body += row(0, '정격 어댑터', 1.0, COLOR.fit, '기준선');
  body += row(1, '배터리 구동', 0.55, COLOR.accent, '줄인 예산 = 설계');
  body += row(2, '정격 미달 어댑터', 0.75, COLOR.over, '어정쩡 — 고부하에서 출렁', true);
  body += t(x0, y0 + 3 * (rowH + gap) + 8, '※ 비율은 개념 예시입니다 — 실제 폭은 기기·모드 설정에 따라 다릅니다', { size: 11, fill: COLOR.mute });

  return figure(
    '전력 예산 막대 — 정격 어댑터가 기준선, 배터리는 설계상 줄인 예산, 정격 미달 어댑터는 고부하에서 출렁이는 어정쩡한 예산',
    W,
    216,
    body,
    '"배터리에서 느림"과 "어댑터 꽂고 느림"이 같은 축의 다른 지점인 이유입니다.'
  );
}

/**
 * 화면 모드별 마우스 캡처 — 독점 전체화면은 벽, 테두리 없는 창은 개방.
 * dual-monitor-mouse-escape 의 "반대 고민 둘이 같은 스위치" 구조 고정.
 */
function mouseCapture() {
  const W = 640;
  const py = 56;
  const mh = 84;
  const m1w = 128;
  const m2w = 96;

  const monitors = (x0, lockWall) => {
    let s = '';
    s += rect(x0, py, m1w, mh, 'none', { stroke: COLOR.text });
    s += t(x0 + m1w / 2, py + mh + 16, '게임 화면', { anchor: 'middle', size: 11, fill: COLOR.mute });
    s += rect(x0 + m1w + 14, py + 10, m2w, mh - 20, 'none', { stroke: COLOR.line });
    s += t(x0 + m1w + 14 + m2w / 2, py + mh + 16, '보조 모니터', { anchor: 'middle', size: 11, fill: COLOR.mute });
    // 커서 경로
    const cy = py + mh / 2;
    s += `<line x1="${x0 + 22}" y1="${cy}" x2="${x0 + m1w - 12}" y2="${cy}" stroke="${COLOR.accent}" stroke-width="2.5" stroke-dasharray="6 4"/>`;
    if (lockWall) {
      // 오른쪽 끝 벽
      s += `<line x1="${x0 + m1w - 4}" y1="${py + 6}" x2="${x0 + m1w - 4}" y2="${py + mh - 6}" stroke="${COLOR.over}" stroke-width="4"/>`;
      s += t(x0 + m1w - 12, cy - 12, '⟲', { size: 14, fill: COLOR.over });
    } else {
      // 국경 통과 화살표
      s += `<line x1="${x0 + m1w - 12}" y1="${cy}" x2="${x0 + m1w + 14 + 24}" y2="${cy}" stroke="${COLOR.fit}" stroke-width="2.5"/>`;
      s += `<polygon points="${x0 + m1w + 38},${cy - 5} ${x0 + m1w + 46},${cy} ${x0 + m1w + 38},${cy + 5}" fill="${COLOR.fit}"/>`;
    }
    return s;
  };

  let body = '';
  body += t(16, 22, '같은 듀얼 모니터 — 화면 모드가 커서의 국경을 정합니다', { weight: 600, size: 14 });

  const x1 = 16;
  body += t(x1 + (m1w + 14 + m2w) / 2, 44, '① 전체화면 (독점)', { anchor: 'middle', size: 12, weight: 600, fill: COLOR.over });
  body += monitors(x1, true);
  body += t(x1 + (m1w + 14 + m2w) / 2, py + mh + 36, '게임이 커서를 가둡니다 — 이탈 사고 없음', { anchor: 'middle', size: 11, fill: COLOR.mute });

  const x2 = 344;
  body += t(x2 + (m1w + 14 + m2w) / 2, 44, '② 테두리 없는 창 / 창 모드', { anchor: 'middle', size: 12, weight: 600, fill: COLOR.fit });
  body += monitors(x2, false);
  body += t(x2 + (m1w + 14 + m2w) / 2, py + mh + 36, '바탕화면의 일부 — 커서가 자유롭게 넘어갑니다', { anchor: 'middle', size: 11, fill: COLOR.mute });

  return figure(
    '화면 모드별 마우스 캡처 — 독점 전체화면은 커서를 가두고, 테두리 없는 창은 옆 모니터로 열려 있습니다',
    W,
    206,
    body,
    '"나가서 문제"면 ①로, "안 나가서 문제"면 ②로 — 반대 고민 둘의 스위치가 같은 이유입니다.'
  );
}

/**
 * "켜짐 ≠ 부팅" — 전원부터 모니터까지의 릴레이.
 * pc-boot-no-display 의 진단 프레임 고정: 팬 회전은 첫 주자일 뿐.
 */
function bootRelay() {
  const W = 640;
  const y0 = 64;
  const h = 44;
  const stops = ['전원', 'CPU', '램', '그래픽', '케이블', '모니터'];
  const bw = 78;
  const gap = 26;
  const x0 = 16;

  let body = '';
  body += t(16, 22, '화면이 나오기까지의 릴레이 — 팬 회전은 첫 주자가 뛰었다는 뜻일 뿐입니다', { weight: 600, size: 14 });

  stops.forEach((name, i) => {
    const x = x0 + i * (bw + gap);
    const isFirst = i === 0;
    body += rect(x, y0, bw, h, isFirst ? COLOR.soft : 'none', { stroke: isFirst ? COLOR.fit : COLOR.line });
    body += t(x + bw / 2, y0 + h / 2 + 5, name, { anchor: 'middle', size: 13, weight: 600, fill: isFirst ? COLOR.fit : COLOR.text });
    if (i < stops.length - 1) {
      const ax = x + bw + 4;
      body += `<line x1="${ax}" y1="${y0 + h / 2}" x2="${ax + gap - 8}" y2="${y0 + h / 2}" stroke="${COLOR.mute}" stroke-width="2"/>`;
      body += `<polygon points="${ax + gap - 8},${y0 + h / 2 - 4} ${ax + gap - 1},${y0 + h / 2} ${ax + gap - 8},${y0 + h / 2 + 4}" fill="${COLOR.mute}"/>`;
    }
  });

  // 첫 구간 주석: 팬이 도는 지점
  body += t(x0 + bw / 2, y0 + h + 20, '팬이 도는 건', { anchor: 'middle', size: 11, fill: COLOR.fit });
  body += t(x0 + bw / 2, y0 + h + 34, '여기까지의 증거', { anchor: 'middle', size: 11, fill: COLOR.fit });

  // 안쪽 구간 (CPU·램·그래픽): 비프음·LED가 알려주는 구간
  const innerX = x0 + (bw + gap) * 1 - 8;
  const innerW = bw * 3 + gap * 2 + 16;
  body += `<line x1="${innerX}" y1="${y0 - 14}" x2="${innerX + innerW}" y2="${y0 - 14}" stroke="${COLOR.over}" stroke-dasharray="5 4" stroke-width="2"/>`;
  body += t(innerX + innerW / 2, y0 - 22, '멈추면 비프음·디버그 LED가 가리키는 구간 (안쪽 격리: 재장착)', { anchor: 'middle', size: 11, fill: COLOR.over });

  // 바깥 구간 (케이블·모니터): 공짜 격리
  const outX = x0 + (bw + gap) * 4 - 8;
  const outW = bw * 2 + gap + 16;
  body += `<line x1="${outX}" y1="${y0 + h + 14}" x2="${outX + outW}" y2="${y0 + h + 14}" stroke="${COLOR.accent}" stroke-width="2"/>`;
  body += t(outX + outW / 2, y0 + h + 30, '바깥 격리부터 (공짜) —', { anchor: 'middle', size: 11, fill: COLOR.accent });
  body += t(outX + outW / 2, y0 + h + 44, '메뉴·소스·케이블·포트', { anchor: 'middle', size: 11, fill: COLOR.accent });

  return figure(
    '부팅 릴레이 — 전원·CPU·램·그래픽·케이블·모니터 중 어디서 바통이 떨어졌는지 찾는 진단',
    W,
    174,
    body,
    '진단 순서는 거꾸로가 쌉니다 — 바깥(케이블·모니터)을 공짜로 먼저 자르고, 안쪽(램·그래픽 재장착)으로 들어갑니다.'
  );
}

/**
 * 게임 중 꺼짐 — 꺼진 모양 세 갈래.
 * pc-shutdown-during-game 의 "꺼진 모양이 단서" 판정 고정.
 */
function shutdownShape() {
  const W = 640;
  const panelW = 188;
  const gap = 20;
  const boxY = 56;
  const boxH = 64;

  const panel = (px0, label, labelColor, desc1, desc2) => {
    let s = '';
    s += t(px0 + panelW / 2, 44, label, { anchor: 'middle', size: 12, weight: 600, fill: labelColor });
    s += t(px0 + panelW / 2, 158, desc1, { anchor: 'middle', size: 11, fill: COLOR.mute });
    s += t(px0 + panelW / 2, 174, desc2, { anchor: 'middle', size: 11, fill: COLOR.mute });
    return s;
  };

  let body = '';
  body += t(16, 22, '게임 중 꺼짐 — 꺼진 모양이 갈래를 알려줍니다', { weight: 600, size: 14 });

  // ① 무징후 컷: 화면이 즉시 검게 — 실선이 뚝 끊김
  const x1 = 16;
  body += rect(x1, boxY, panelW, boxH, 'none', { stroke: COLOR.line });
  body += `<line x1="${x1 + 12}" y1="${boxY + 32}" x2="${x1 + 96}" y2="${boxY + 32}" stroke="${COLOR.over}" stroke-width="4"/>`;
  body += t(x1 + 104, boxY + 37, '✕', { size: 15, weight: 700, fill: COLOR.over });
  body += panel(x1, '① 아무 징후 없이 툭', COLOR.over, '전원 계열 유력', '콘센트 직결 → 커넥터 → 용량·나이');

  // ② 재부팅: 끊겼다 다시 시작 — 선이 끊긴 뒤 재개
  const x2 = 16 + panelW + gap;
  body += rect(x2, boxY, panelW, boxH, 'none', { stroke: COLOR.line });
  body += `<line x1="${x2 + 12}" y1="${boxY + 32}" x2="${x2 + 76}" y2="${boxY + 32}" stroke="${COLOR.accent}" stroke-width="4"/>`;
  body += `<path d="M ${x2 + 84} ${boxY + 32} a 10 10 0 1 1 -4 -18" fill="none" stroke="${COLOR.accent}" stroke-width="2.5"/>`;
  body += `<line x1="${x2 + 108}" y1="${boxY + 32}" x2="${x2 + 172}" y2="${boxY + 32}" stroke="${COLOR.accent}" stroke-width="4"/>`;
  body += panel(x2, '② 혼자 꺼졌다 켜짐', COLOR.accent, '가려진 오류 화면일 수 있음', '자동 재시작 해제가 1단계');

  // ③ 부하 시간·계절 비례: 서서히 차오르다 컷 — 상승 곡선 끝 절단
  const x3 = 16 + (panelW + gap) * 2;
  body += rect(x3, boxY, panelW, boxH, 'none', { stroke: COLOR.line });
  {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const x = i / 20;
      pts.push(`${(x3 + 12 + x * 130).toFixed(1)},${(boxY + 52 - 40 * x * x).toFixed(1)}`);
    }
    body += `<polyline points="${pts.join(' ')}" fill="none" stroke="${COLOR.over}" stroke-width="3" stroke-linejoin="round"/>`;
    body += `<line x1="${x3 + 142}" y1="${boxY + 8}" x2="${x3 + 142}" y2="${boxY + 56}" stroke="${COLOR.over}" stroke-width="2" stroke-dasharray="4 3"/>`;
  }
  body += panel(x3, '③ 한참 하다·여름에', COLOR.over, '온도 보호 유력', '온도 그래프 거동으로 판정');

  return figure(
    '게임 중 꺼짐의 세 가지 모양 — 무징후 컷은 전원, 재부팅은 가려진 오류 가능, 부하 시간 비례는 온도',
    W,
    190,
    body,
    '모양으로 갈래를 좁힌 뒤의 순서는 본문대로 — 자동 재시작 해제가 공짜 1단계입니다.'
  );
}

/**
 * 속도는 제일 약한 고리가 정한다 — 랜 연결 경로의 사슬.
 * lan-cable-cat 본문의 구조 서술과 같은 예시(CAT.5 케이블이 고리)입니다.
 */
function weakLinkChain() {
  const W = 640;
  const boxes = [
    ['요금제', '1G', false],
    ['벽 배선', '1G', false],
    ['랜선', 'CAT.5', true], // 여기가 고리
    ['공유기 포트', '1G', false],
    ['컴퓨터', '1G', false],
  ];
  const bw = 100;
  const gap = 24;
  const x0 = 16;
  const y0 = 44;

  const body = `
${t(16, 24, '속도는 경로에서 제일 낮은 것에 맞춰집니다', { weight: 600, size: 14 })}
${boxes
  .map(([name, spec, isWeak], i) => {
    const x = x0 + i * (bw + gap);
    return `${rect(x, y0, bw, 44, isWeak ? 'var(--fig-over)' : COLOR.soft, { r: 6, stroke: isWeak ? '' : COLOR.line })}
${t(x + bw / 2, y0 + 19, name, { size: 12, anchor: 'middle', fill: isWeak ? COLOR.text : COLOR.text })}
${t(x + bw / 2, y0 + 36, spec, { size: 11, anchor: 'middle', weight: isWeak ? 700 : 400, fill: isWeak ? COLOR.text : COLOR.mute })}
${i < boxes.length - 1 ? `<line x1="${x + bw}" y1="${y0 + 22}" x2="${x + bw + gap}" y2="${y0 + 22}" stroke="${COLOR.line}" stroke-width="2"/>` : ''}`;
  })
  .join('\n')}
${t(x0 + 2 * (bw + gap) + bw / 2, y0 + 66, '↑ 전체가 100Mbps 로 떨어집니다', { size: 12, anchor: 'middle', weight: 600 })}`;

  return figure(
    '랜 연결 경로의 약한 고리',
    W,
    124,
    body,
    '넷이 기가급이어도 하나가 CAT.5 면 전체가 100Mbps 입니다. 케이블만 바꿔서 안 빨라지는 이유이기도 합니다.'
  );
}

/**
 * 메시의 두 가지 백홀 — 무선(대역을 나눠 씀) vs 유선(손실 없음).
 * mesh-wifi-backhaul 본문의 구조 서술을 그림으로.
 */
function meshBackhaul() {
  const W = 640;
  const box = (x, y, w, label, sub) =>
    `${rect(x, y, w, 40, COLOR.soft, { r: 6, stroke: COLOR.line })}
${t(x + w / 2, y + 17, label, { size: 12, anchor: 'middle' })}
${sub ? t(x + w / 2, y + 32, sub, { size: 10, anchor: 'middle', fill: COLOR.mute }) : ''}`;

  const body = `
${t(16, 22, '같은 메시라도 백홀이 다르면 성능이 다릅니다', { weight: 600, size: 14 })}

${t(16, 52, '무선 백홀', { size: 12, weight: 600, fill: COLOR.mute })}
${box(90, 36, 110, '본체')}
${box(330, 36, 110, '위성', '오가는 몫만큼 깎임')}
<line x1="200" y1="56" x2="330" y2="56" stroke="${COLOR.line}" stroke-width="2" stroke-dasharray="6 5"/>
${t(265, 48, '전파', { size: 10, anchor: 'middle', fill: COLOR.mute })}
<line x1="440" y1="56" x2="500" y2="56" stroke="${COLOR.line}" stroke-dasharray="2 3"/>
${t(535, 60, '안방의 폰', { size: 11, fill: COLOR.mute })}

${t(16, 122, '유선 백홀', { size: 12, weight: 600 })}
${box(90, 106, 110, '본체')}
${box(240, 106, 90, '단자함', '벽 속 배선')}
${box(330 + 40, 106, 110, '위성', '깎임 없음')}
<line x1="200" y1="126" x2="240" y2="126" stroke="${COLOR.accent}" stroke-width="3"/>
<line x1="330" y1="126" x2="370" y2="126" stroke="${COLOR.accent}" stroke-width="3"/>
<line x1="480" y1="126" x2="520" y2="126" stroke="${COLOR.line}" stroke-dasharray="2 3"/>
${t(555, 130, '안방의 폰', { size: 11, fill: COLOR.mute })}

${t(16, 178, '유선(색선)은 위성까지의 뒷길에서 무선 손실이 통째로 사라집니다.', { weight: 600, size: 12 })}`;

  return figure(
    '메시 무선 백홀과 유선 백홀 비교',
    W,
    192,
    body,
    '점선 = 전파, 색선 = 랜선. 위성 성능의 바닥은 뒷길(백홀)이 정합니다.'
  );
}

/**
 * 단자함 배치 두 가지 — 공유기가 배선의 위에 있느냐가 갈림길.
 * apartment-lan-panel 본문의 ❌/✅ 구조 서술을 그림으로.
 */
function lanPanelLayout() {
  const W = 640;
  const box = (x, y, w, label, sub, warn) =>
    `${rect(x, y, w, 40, warn ? 'var(--fig-over)' : COLOR.soft, { r: 6, stroke: warn ? '' : COLOR.line })}
${t(x + w / 2, y + 17, label, { size: 12, anchor: 'middle' })}
${sub ? t(x + w / 2, y + 32, sub, { size: 10, anchor: 'middle', fill: warn ? COLOR.text : COLOR.mute }) : ''}`;
  const wire = (x1, y1, x2, y2, good) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${good ? COLOR.accent : COLOR.line}" stroke-width="${good ? 3 : 2}"/>`;

  const body = `
${t(16, 22, '공유기가 배선의 위(인입 쪽)에 있느냐가 절반입니다', { weight: 600, size: 14 })}

${t(16, 52, '❌ 흔한 문제 구조', { size: 12, weight: 600, fill: COLOR.mute })}
${box(30, 62, 70, '인입')}
${box(160, 62, 110, '단자함 허브')}
${box(340, 62, 120, '거실 + 공유기')}
${box(340, 112, 120, '다른 방들', '공유기를 안 거침', true)}
${wire(100, 82, 160, 82)}
${wire(270, 82, 340, 82)}
${wire(270, 82, 305, 82)}<line x1="305" y1="82" x2="305" y2="132" stroke="${COLOR.line}" stroke-width="2"/>${wire(305, 132, 340, 132)}
${t(475, 128, '← 서로 다른 식구', { size: 11, fill: COLOR.mute })}

${t(16, 192, '✅ 정석 구조', { size: 12, weight: 600 })}
${box(30, 202, 70, '인입')}
${box(140, 202, 90, '공유기')}
${box(270, 202, 110, '단자함 허브')}
${box(420, 202, 120, '모든 방', '한 네트워크')}
${wire(100, 222, 140, 222, true)}
${wire(230, 222, 270, 222, true)}
${wire(380, 222, 420, 222, true)}

${t(16, 272, '공유기를 단자함 안에 넣거나, 거실에서 되돌림 배선으로 같은 순서를 만듭니다.', { weight: 600, size: 12 })}`;

  return figure(
    '단자함 배치 비교 — 공유기 위치에 따른 구조 차이',
    W,
    288,
    body,
    '허브가 공유기보다 앞(인입 쪽)에 있으면 방 포트들이 공유기 밖에 놓입니다. 색선 = 공유기 아래로 정리된 경로.'
  );
}

/**
 * 무선 속도의 세 관문 — 요금제·공유기·기기 중 최저를 따라감.
 * wifi7-router-upgrade 본문의 관문 구조를 그림으로.
 */
function wifiGates() {
  const W = 640;
  const gates = [
    ['① 인터넷 요금제', '500M', false],
    ['② 공유기', 'WiFi 7', false],
    ['③ 내 기기', 'WiFi 5', true],
  ];
  const bw = 170;
  const gap = 40;
  const x0 = 30;
  const y0 = 46;

  const body = `
${t(16, 24, '무선 속도는 세 관문 중 제일 낮은 것을 따라갑니다', { weight: 600, size: 14 })}
${gates
  .map(([name, spec, isLow], i) => {
    const x = x0 + i * (bw + gap);
    return `${rect(x, y0, bw, 52, isLow ? 'var(--fig-over)' : COLOR.soft, { r: 6, stroke: isLow ? '' : COLOR.line })}
${t(x + bw / 2, y0 + 21, name, { size: 12, anchor: 'middle' })}
${t(x + bw / 2, y0 + 40, spec, { size: 12, anchor: 'middle', weight: isLow ? 700 : 400, fill: isLow ? COLOR.text : COLOR.mute })}
${i < gates.length - 1 ? `<line x1="${x + bw}" y1="${y0 + 26}" x2="${x + bw + gap}" y2="${y0 + 26}" stroke="${COLOR.line}" stroke-width="2"/>` : ''}`;
  })
  .join('\n')}
${t(x0 + 2 * (bw + gap) + bw / 2, y0 + 76, '↑ 이 연결은 WiFi 5 로 성립합니다', { size: 12, anchor: 'middle', weight: 600 })}
${t(16, y0 + 104, '공유기만 7로 올려도, 옛 기기는 옛 세대로 붙습니다 — 기기 세대부터 세어보는 이유입니다.', { size: 12, fill: COLOR.mute })}`;

  return figure(
    '무선 속도의 세 관문 — 요금제·공유기·기기',
    W,
    172,
    body,
    '접속은 양쪽이 공통으로 지원하는 세대로 이루어집니다. 제일 낮은 관문이 전체를 정합니다.'
  );
}

/**
 * 외장하드와 NAS 의 구조 차이 — 한 대의 것 vs 네트워크의 모두.
 * nas-vs-external-hdd 의 판정 기준(공유 대수)을 그림으로.
 */
function nasShare() {
  const W = 640;
  const box = (x, y, w, label, sub, accent) =>
    `${rect(x, y, w, 40, COLOR.soft, { r: 6, stroke: accent ? COLOR.accent : COLOR.line })}
${t(x + w / 2, y + 17, label, { size: 12, anchor: 'middle' })}
${sub ? t(x + w / 2, y + 32, sub, { size: 10, anchor: 'middle', fill: COLOR.mute }) : ''}`;

  const body = `
${t(16, 22, '외장하드는 꽂은 한 대의 것, NAS 는 네트워크의 모두의 것', { weight: 600, size: 14 })}

${t(16, 52, '외장하드', { size: 12, weight: 600, fill: COLOR.mute })}
${box(30, 62, 110, '컴퓨터 A', '지금 꽂힌 곳')}
${box(180, 62, 100, '외장하드')}
<line x1="140" y1="82" x2="180" y2="82" stroke="${COLOR.line}" stroke-width="3"/>
${box(330, 62, 100, '노트북 B', '안 보임')}
${box(460, 62, 100, '폰', '안 보임')}

${t(16, 142, 'NAS', { size: 12, weight: 600 })}
${box(30, 152, 110, '컴퓨터 A')}
${box(180, 152, 100, '노트북 B')}
${box(310, 152, 80, '폰')}
${box(430, 152, 130, 'NAS', '공유기 아래 · 항상 켜짐', true)}
<line x1="85" y1="192" x2="85" y2="212" stroke="${COLOR.accent}" stroke-width="2"/>
<line x1="230" y1="192" x2="230" y2="212" stroke="${COLOR.accent}" stroke-width="2"/>
<line x1="350" y1="192" x2="350" y2="212" stroke="${COLOR.accent}" stroke-width="2"/>
<line x1="495" y1="192" x2="495" y2="212" stroke="${COLOR.accent}" stroke-width="2"/>
<line x1="85" y1="212" x2="495" y2="212" stroke="${COLOR.accent}" stroke-width="2"/>
${t(290, 232, '집 안 네트워크 — 전부 동시에 같은 저장소를 봅니다', { size: 11, anchor: 'middle', fill: COLOR.mute })}

${t(16, 262, '그래서 판정 기준은 용량이 아니라 "몇 대가 같이 쓰느냐"입니다.', { weight: 600, size: 12 })}`;

  return figure(
    '외장하드와 NAS 의 구조 차이',
    W,
    276,
    body,
    '외장하드는 꽂은 컴퓨터에서만 보입니다. NAS 는 네트워크에 붙어 모든 기기에서 동시에 보이고, 그게 값의 이유입니다.'
  );
}

/**
 * 기본 쿨러와 타워형 쿨러의 소음 구조 — 작은 팬 고회전 vs 큰 팬 저회전.
 * cpu-stock-cooler 의 소음 기준 서술을 그림으로.
 */
function coolerFanNoise() {
  const W = 640;
  const body = `
${t(16, 22, '같은 열을 빼는 두 가지 방법', { weight: 600, size: 14 })}

${t(16, 52, '기본 쿨러', { size: 12, weight: 600, fill: COLOR.mute })}
<circle cx="90" cy="100" r="28" fill="${COLOR.soft}" stroke="${COLOR.line}"/>
${t(90, 104, '작은 팬', { size: 10, anchor: 'middle', fill: COLOR.mute })}
${t(150, 92, '빠르게 돌아야 합니다', { size: 12 })}
${t(150, 110, '→ 부하 때 소음이 가파르게 올라감', { size: 11, fill: 'var(--fig-over)', weight: 600 })}

${t(16, 162, '타워형 사제 쿨러', { size: 12, weight: 600 })}
${rect(60, 176, 24, 56, COLOR.soft, { r: 3, stroke: COLOR.line })}
<circle cx="130" cy="204" r="42" fill="${COLOR.soft}" stroke="${COLOR.accent}"/>
${t(130, 208, '큰 팬', { size: 11, anchor: 'middle' })}
${t(196, 196, '천천히 돌아도 같은 열을 뺍니다', { size: 12 })}
${t(196, 214, '→ 같은 부하에서 조용함', { size: 11, fill: COLOR.accent, weight: 600 })}
${t(46, 246, '↑ 큰 방열판', { size: 10, fill: COLOR.mute })}

${t(16, 276, '온도가 아니라 소음 때문에 바꾸는 경우가 많은 이유입니다.', { weight: 600, size: 12 })}`;

  return figure(
    '기본 쿨러와 타워형 쿨러의 소음 구조 차이',
    W,
    292,
    body,
    '팬 소음은 회전수를 따라 가파르게 올라갑니다. 큰 방열판 + 큰 팬은 같은 열을 낮은 회전수로 빼서 조용합니다.'
  );
}

/**
 * SSD 빈 공간 = 쓰기 캐시 — 차 있을수록 캐시가 줄어드는 구조.
 * ssd-full-slowdown 의 ② 절을 그림으로.
 */
function ssdCacheShrink() {
  const W = 640;
  const scale = 5.6; // % 당 픽셀
  const bar = (y, used, label) => {
    const x0 = 130;
    const cacheW = (100 - used) * scale * 0.5; // 빈 공간의 절반을 캐시로 표시
    return `${t(16, y + 16, label, { size: 12 })}
${rect(x0, y, used * scale, 24, COLOR.soft, { r: 3, stroke: COLOR.line })}
${rect(x0 + used * scale, y, cacheW, 24, COLOR.accent, { r: 3 })}
${rect(x0 + used * scale + cacheW, y, (100 - used) * scale - cacheW, 24, 'none', { r: 3, stroke: COLOR.line })}
${t(x0 + used * scale / 2, y + 16, '데이터', { size: 10, anchor: 'middle', fill: COLOR.mute })}
${t(x0 + used * scale + cacheW / 2, y + 16, cacheW > 40 ? '빠른 쓰기 캐시' : '캐시', { size: 10, anchor: 'middle', fill: '#fff' })}`;
  };

  const body = `
${t(16, 22, '빈 공간의 일부가 빠른 쓰기 캐시로 쓰입니다', { weight: 600, size: 14 })}
${bar(40, 30, '30% 사용')}
${bar(84, 60, '60% 사용')}
${bar(128, 90, '90% 사용')}
${t(130, 176, '차 있을수록 캐시로 쓸 빈 공간 자체가 줄어듭니다 — 지속 쓰기가 먼저 무너지는 이유입니다.', { size: 12, fill: COLOR.mute })}`;

  return figure(
    'SSD 사용량에 따라 쓰기 캐시가 줄어드는 구조',
    W,
    192,
    body,
    '요즘 SSD 는 빈 공간 일부를 SLC 방식 캐시로 씁니다. 90% 사용 시점에는 캐시가 몇 % 몫만 남습니다. 정도는 제품마다 다릅니다.'
  );
}

/**
 * 용량 다른 램의 유연(Flex) 모드 — 겹치는 구간만 듀얼.
 * mixed-ram-capacity 의 ASCII 도식을 SVG 로.
 */
function ramFlexMode() {
  const W = 640;
  const scale = 22; // GB 당 픽셀
  const x0 = 150;
  const body = `
${t(16, 22, '8GB + 16GB 를 꽂으면 — 겹치는 만큼만 듀얼', { weight: 600, size: 14 })}

${t(16, 56, '슬롯 A · 8GB', { size: 12 })}
${rect(x0, 42, 8 * scale, 22, COLOR.accent, { r: 3 })}

${t(16, 92, '슬롯 B · 16GB', { size: 12 })}
${rect(x0, 78, 8 * scale, 22, COLOR.accent, { r: 3 })}
${rect(x0 + 8 * scale, 78, 8 * scale, 22, COLOR.soft, { r: 3, stroke: COLOR.line })}

<line x1="${x0 + 8 * scale}" y1="34" x2="${x0 + 8 * scale}" y2="110" stroke="${COLOR.line}" stroke-dasharray="4 3"/>

${t(x0 + 4 * scale, 130, '8+8 = 듀얼 채널', { size: 12, anchor: 'middle', weight: 600, fill: COLOR.accent })}
${t(x0 + 4 * scale, 148, '대역폭 2배 구간', { size: 11, anchor: 'middle', fill: COLOR.mute })}
${t(x0 + 12 * scale, 130, '나머지 8 = 싱글', { size: 12, anchor: 'middle', weight: 600 })}
${t(x0 + 12 * scale, 148, '절반 대역폭 구간', { size: 11, anchor: 'middle', fill: COLOR.mute })}

${t(16, 180, '전부 싱글이 되는 게 아니라, 손해가 생각보다 작은 이유입니다.', { weight: 600, size: 12 })}`;

  return figure(
    '용량 다른 램의 유연 모드 동작 — 겹치는 구간만 듀얼 채널',
    W,
    196,
    body,
    '지원 방식은 보드·컨트롤러에 따라 다르지만, 요즘 시스템 대부분이 이 유연한 방식으로 돕니다.'
  );
}

/**
 * 논/세미/풀 모듈러 — 케이블이 어디까지 탈착되는지의 차이.
 * modular-psu 본문의 "성능이 아니라 구성의 차이" 서술을 그림으로 고정합니다.
 */
function psuModularTypes() {
  const W = 640;
  const cols = [
    {
      x: 16,
      name: '논 모듈러',
      note: '안 쓰는 선까지 전부 달려 나옵니다',
      slots: ['fixed-used', 'fixed-used', 'fixed-used', 'fixed-idle', 'fixed-idle', 'fixed-idle'],
    },
    {
      x: 226,
      name: '세미 모듈러',
      note: '24핀·CPU 선만 고정, 나머지는 탈착',
      slots: ['fixed-used', 'fixed-used', 'plug-used', 'socket', 'socket', 'socket'],
    },
    {
      x: 436,
      name: '풀 모듈러',
      note: '필요한 선만 골라 꽂습니다',
      slots: ['plug-used', 'plug-used', 'plug-used', 'socket', 'socket', 'socket'],
    },
  ];
  const colW = 188;
  const boxY = 36;
  const boxH = 42;
  const cableTop = boxY + boxH;

  let body = '';
  for (const c of cols) {
    body += t(c.x, 24, c.name, { weight: 600, size: 14 });
    body += rect(c.x, boxY, colW, boxH, COLOR.soft, { stroke: COLOR.line });
    body += t(c.x + colW / 2, boxY + 26, '파워', { anchor: 'middle', fill: COLOR.mute, size: 12 });

    c.slots.forEach((kind, i) => {
      const sx = c.x + 22 + i * 29;
      if (kind === 'fixed-used' || kind === 'fixed-idle') {
        // 본체에 박혀 나오는 선 — 쓰는 선은 진하게, 안 쓰는 선은 흐리고 짧게
        const used = kind === 'fixed-used';
        body += `<line x1="${sx}" y1="${cableTop}" x2="${sx}" y2="${used ? 152 : 138}" stroke="${
          used ? COLOR.fit : COLOR.mute
        }" stroke-width="${used ? 4 : 3}"${used ? '' : ' stroke-dasharray="5 4" opacity="0.65"'}/>`;
        if (!used) body += t(sx, 132, '×', { anchor: 'middle', fill: COLOR.mute, size: 11 });
      } else {
        // 탈착 소켓 — 꽂은 자리만 선이 내려갑니다
        body += `<rect x="${sx - 6}" y="${cableTop - 5}" width="12" height="10" rx="2" fill="${
          COLOR.soft
        }" stroke="${kind === 'plug-used' ? COLOR.fit : COLOR.line}" stroke-width="1.5"/>`;
        if (kind === 'plug-used') {
          body += `<line x1="${sx}" y1="${cableTop + 5}" x2="${sx}" y2="152" stroke="${COLOR.fit}" stroke-width="4"/>`;
        }
      }
    });

    body += t(c.x, 174, c.note, { fill: COLOR.mute, size: 12 });
  }

  body += t(16, 202, '전기 성능은 셋 다 같습니다 — 갈리는 것은 케이블 구성뿐입니다.', {
    weight: 600,
    size: 13,
  });

  return figure(
    '논 모듈러는 모든 케이블이 고정, 세미 모듈러는 필수선만 고정, 풀 모듈러는 전부 탈착',
    W,
    212,
    body,
    '점선(×)이 논 모듈러의 숙제 — 안 쓰는 선도 케이스 어딘가에 넣어야 합니다. 빈 소켓은 그냥 비워 두는 게 정상 사용입니다.'
  );
}

/**
 * 유선 vs 무선 — 평균 지연은 비슷해도 순간 변동(튐)이 다르다.
 * desktop-wifi-vs-lan 의 "평균의 세계 / 변동의 세계" 서술을 그림으로 고정합니다.
 */
function wifiJitter() {
  const W = 640;
  const rowH = 96;
  const x0 = 90;
  const plotW = 520;
  const n = 40;
  const step = plotW / (n - 1);

  // 지연 시계열 (픽셀 오프셋). 유선: 잔잔. 무선: 대체로 잔잔 + 가끔 튐.
  const wiredBase = 18;
  const wired = Array.from({ length: n }, (_, i) => wiredBase + ((i * 7) % 3));
  const wifi = Array.from({ length: n }, (_, i) => {
    const base = 22 + ((i * 5) % 4);
    if (i === 11) return base + 34;
    if (i === 12) return base + 18;
    if (i === 27) return base + 46;
    if (i === 28) return base + 12;
    return base;
  });

  const line = (data, yTop, color) => {
    const pts = data.map((v, i) => `${(x0 + i * step).toFixed(1)},${yTop + 70 - v}`).join(' ');
    return `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
  };

  let body = '';
  // 유선 행
  body += t(16, 46, '유선', { weight: 600, size: 14 });
  body += `<line x1="${x0}" y1="${rowH - 26}" x2="${x0 + plotW}" y2="${rowH - 26}" stroke="${COLOR.line}"/>`;
  body += line(wired, rowH - 96, COLOR.fit);
  body += t(x0 + plotW, 40, '변동 거의 없음', { anchor: 'end', fill: COLOR.mute, size: 12 });

  // 무선 행
  const y2 = rowH + 30;
  body += t(16, y2 + 46, '무선', { weight: 600, size: 14 });
  body += `<line x1="${x0}" y1="${y2 + rowH - 26}" x2="${x0 + plotW}" y2="${y2 + rowH - 26}" stroke="${COLOR.line}"/>`;
  body += line(wifi, y2 + rowH - 96, COLOR.over);
  body += t(x0 + 11 * step, y2 + 18, '↑ 이 순간이 게임에서는 렉', { fill: COLOR.mute, size: 12 });

  body += t(16, y2 + rowH + 22, '평균만 보면 둘은 비슷합니다 — 갈리는 것은 튀는 순간의 유무입니다.', {
    weight: 600,
    size: 13,
  });

  return figure(
    '유선은 지연이 잔잔하고, 무선은 평균은 비슷해도 가끔 크게 튄다',
    W,
    rowH * 2 + 66,
    body,
    '웹·영상은 버퍼가 저 튐을 숨겨 주지만, 실시간 게임은 튐이 그대로 렉으로 보입니다.'
  );
}

/**
 * 같은 조합이라도 해상도·설정에 따라 병목의 방향이 바뀐다.
 * cpu-gpu-bottleneck 의 "해상도가 저울을 움직인다" 서술을 프레임당 릴레이로 고정합니다.
 */
function cpuGpuRelay() {
  const W = 640;
  const x0 = 150;
  const scale = 30; // 임의 시간 단위당 픽셀

  const row = (y, label, cpu, gpu, boundLabel, boundCpu) => {
    let b = '';
    b += t(16, y + 19, label, { weight: 600, size: 13 });
    // CPU 구간 (준비)
    b += rect(x0, y, cpu * scale, 26, boundCpu ? COLOR.over : COLOR.soft, {
      stroke: boundCpu ? undefined : COLOR.line,
    });
    b += t(x0 + (cpu * scale) / 2, y + 17, 'CPU 준비', {
      anchor: 'middle',
      size: 12,
      fill: boundCpu ? '#fff' : COLOR.mute,
      weight: boundCpu ? 600 : undefined,
    });
    // GPU 구간 (그리기)
    b += rect(x0 + cpu * scale + 4, y, gpu * scale, 26, boundCpu ? COLOR.soft : COLOR.over, {
      stroke: boundCpu ? COLOR.line : undefined,
    });
    b += t(x0 + cpu * scale + 4 + (gpu * scale) / 2, y + 17, 'GPU 그리기', {
      anchor: 'middle',
      size: 12,
      fill: boundCpu ? COLOR.mute : '#fff',
      weight: boundCpu ? undefined : 600,
    });
    b += t(x0 + cpu * scale + 4 + gpu * scale + 10, y + 17, boundLabel, {
      size: 12,
      fill: COLOR.mute,
    });
    return b;
  };

  let body = '';
  body += t(16, 22, '한 프레임 = CPU가 준비하고 GPU가 그리는 릴레이', { weight: 600, size: 14 });
  body += row(40, '1080p 고주사율', 6, 3, '← CPU가 병목', true);
  body += row(82, '4K 고화질', 4, 9, '← GPU가 병목', false);

  body += t(16, 138, '부품은 그대로인데 해상도·설정이 저울을 움직입니다.', { weight: 600, size: 13 });
  body += t(16, 158, '그래서 조합만 보고 병목을 단정하는 계산기는 성립하지 않습니다.', {
    fill: COLOR.mute,
    size: 12,
  });

  return figure(
    '같은 조합이라도 1080p 고주사율에서는 CPU가, 4K에서는 GPU가 병목이 된다',
    W,
    170,
    body,
    '더 오래 걸리는 쪽(진한 칸)이 그 순간의 병목입니다 — 프레임마다 이 릴레이가 반복됩니다.'
  );
}

/**
 * 노트북 OS 는 한 마당, 모바일 OS 는 방마다 벽 — 개발 도구 체인이 막히는 이유.
 * ipad-coding-study 의 "성능이 아니라 구조" 서술을 그림으로 고정합니다.
 */
function tabletOsWall() {
  const W = 640;

  let body = '';
  // 왼쪽: 노트북 OS
  body += t(16, 22, '노트북 OS — 한 마당', { weight: 600, size: 14 });
  body += rect(16, 34, 290, 150, COLOR.soft, { stroke: COLOR.line });
  const tools = [
    ['에디터', 30, 52],
    ['터미널', 120, 52],
    ['로컬 서버', 205, 52],
    ['도커', 30, 106],
    ['런타임 설치', 120, 106],
  ];
  for (const [name, x, y] of tools) {
    body += rect(x, y, name.length * 13 + 22, 30, COLOR.soft, { stroke: COLOR.fit });
    body += t(x + 11, y + 20, name, { size: 12 });
  }
  body += t(30, 168, '서로 자유롭게 연결 — 개발 도구 체인이 성립', { fill: COLOR.mute, size: 12 });

  // 오른쪽: 모바일 OS
  body += t(334, 22, '모바일 OS — 방마다 벽(샌드박스)', { weight: 600, size: 14 });
  body += rect(334, 34, 290, 150, COLOR.soft, { stroke: COLOR.line });
  const cells = [
    ['강의 앱', 348],
    ['필기 앱', 441],
    ['학습 앱', 534],
  ];
  for (const [name, x] of cells) {
    body += rect(x, 52, 76, 54, COLOR.soft, { stroke: COLOR.line });
    body += t(x + 38, 84, name, { anchor: 'middle', size: 12 });
  }
  // 막힌 도구 체인
  body += `<line x1="348" y1="136" x2="610" y2="136" stroke="${COLOR.over}" stroke-width="2.5" stroke-dasharray="6 4"/>`;
  body += t(479, 128, '시스템 전체를 쓰는 개발 도구 체인', { anchor: 'middle', size: 12, fill: COLOR.over });
  body += t(479, 152, '✕ 벽을 넘지 못해 들어올 수 없음', { anchor: 'middle', size: 12, fill: COLOR.over, weight: 600 });
  body += t(348, 174, '각 앱은 자기 방 안에서만 — 칩 성능과 무관', { fill: COLOR.mute, size: 12 });

  body += t(16, 210, '그래서 상위 모델·키보드로도 이 경계는 움직이지 않습니다.', { weight: 600, size: 13 });

  return figure(
    '노트북 OS는 도구들이 자유롭게 연결되지만, 모바일 OS는 앱마다 벽이 있어 개발 도구 체인이 못 들어온다',
    W,
    222,
    body,
    '벽 안에서 되는 일(강의·필기·학습 앱)과 벽 때문에 안 되는 일(로컬 개발 환경)의 경계입니다.'
  );
}

/**
 * 같은 미니PC 의 두 얼굴 — 소음은 부하의 함수.
 * mini-pc-noise 의 "무소음/못쓰겠다 사용기가 공존하는 이유" 서술을 곡선으로 고정합니다.
 */
function noiseVsLoad() {
  const W = 640;
  const x0 = 56;
  const y0 = 150; // 바닥
  const plotW = 550;

  // 부하-소음 곡선: 저부하 평탄 → 임계 이후 가파름
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const x = i / 40;
    const noise = x < 0.45 ? 6 + x * 10 : 10.5 + Math.pow((x - 0.45) / 0.55, 1.6) * 95;
    pts.push(`${(x0 + x * plotW).toFixed(1)},${(y0 - noise).toFixed(1)}`);
  }

  let body = '';
  body += t(16, 22, '같은 미니PC, 소음은 부하가 정합니다', { weight: 600, size: 14 });

  // 축
  body += `<line x1="${x0}" y1="${y0}" x2="${x0 + plotW}" y2="${y0}" stroke="${COLOR.line}"/>`;
  body += `<line x1="${x0}" y1="${y0}" x2="${x0}" y2="40" stroke="${COLOR.line}"/>`;
  body += t(x0 - 8, 46, '소음', { anchor: 'end', size: 12, fill: COLOR.mute });
  body += t(x0 + plotW, y0 + 18, '부하 →', { anchor: 'end', size: 12, fill: COLOR.mute });

  // 구간 배경 라벨
  body += t(x0 + plotW * 0.22, y0 + 18, '웹 · 문서 · 영상', { anchor: 'middle', size: 12, fill: COLOR.mute });
  body += t(x0 + plotW * 0.8, y0 + 18, '게임 · 인코딩 · 지속 고부하', { anchor: 'middle', size: 12, fill: COLOR.mute });
  body += `<line x1="${x0 + plotW * 0.45}" y1="${y0}" x2="${x0 + plotW * 0.45}" y2="44" stroke="${COLOR.line}" stroke-dasharray="4 3"/>`;

  body += `<polyline points="${pts.join(' ')}" fill="none" stroke="${COLOR.over}" stroke-width="3" stroke-linejoin="round"/>`;

  body += t(x0 + plotW * 0.2, y0 - 26, '"무소음 수준" 사용기의 구간', { anchor: 'middle', size: 12, fill: COLOR.fit });
  body += t(x0 + plotW * 0.76, 60, '"못 쓰겠다" 사용기의 구간', { anchor: 'middle', size: 12, fill: COLOR.over });

  return figure(
    '미니PC 소음은 저부하에서 평탄하다가 지속 고부하에서 가파르게 올라간다',
    W,
    176,
    body,
    '두 사용기는 같은 제품의 다른 구간 이야기입니다 — 판정은 내 부하가 어느 구간이냐로 하면 됩니다.'
  );
}

/**
 * 파티션은 논리적 구획일 뿐 물리 디스크는 한 장 — 파티션 ≠ 백업.
 * ssd-partition 의 오해 교정 기둥을 그림으로 고정합니다.
 */
function partitionOneDisk() {
  const W = 640;

  let body = '';
  body += t(16, 22, '화면에는 두 개로 보여도', { weight: 600, size: 14 });
  // 탐색기 아이콘 두 개
  body += rect(16, 34, 120, 44, COLOR.soft, { stroke: COLOR.line });
  body += t(76, 54, 'C:', { anchor: 'middle', weight: 600, size: 14 });
  body += t(76, 70, '시스템', { anchor: 'middle', size: 11, fill: COLOR.mute });
  body += rect(150, 34, 120, 44, COLOR.soft, { stroke: COLOR.line });
  body += t(210, 54, 'D:', { anchor: 'middle', weight: 600, size: 14 });
  body += t(210, 70, '자료', { anchor: 'middle', size: 11, fill: COLOR.mute });

  body += t(360, 22, '실제 물건은 한 장입니다', { weight: 600, size: 14 });
  // SSD 한 장, 내부에 C/D 구획
  body += rect(360, 34, 260, 60, COLOR.soft, { stroke: COLOR.text });
  body += rect(368, 42, 118, 44, COLOR.fit);
  body += t(427, 68, 'C:', { anchor: 'middle', fill: '#fff', weight: 600, size: 13 });
  body += rect(492, 42, 118, 44, COLOR.fit);
  body += t(551, 68, 'D:', { anchor: 'middle', fill: '#fff', weight: 600, size: 13 });
  body += t(360, 110, 'SSD 한 장 위의 논리적 구획', { size: 12, fill: COLOR.mute });

  // 고장 균열 — 디스크 전체를 관통
  body += `<polyline points="358,30 420,58 395,80 470,64 450,98" fill="none" stroke="${COLOR.over}" stroke-width="3" stroke-linejoin="round"/>`;
  body += t(370, 130, '⚡ 물리 고장은 구획을 가리지 않습니다 — C도 D도 같이 갑니다', {
    size: 12,
    fill: COLOR.over,
    weight: 600,
  });

  body += t(16, 158, '그래서 파티션은 백업이 아닙니다 — 백업은 다른 매체에 둔 사본입니다.', {
    weight: 600,
    size: 13,
  });

  return figure(
    '파티션 C와 D는 한 장의 SSD 위 논리 구획이라, 물리 고장이면 둘 다 잃는다',
    W,
    170,
    body,
    '드라이브 문자가 달라 보여도 물리적으로는 한 장 — 재설치 편의는 주지만 데이터 안전은 못 줍니다.'
  );
}

/**
 * 응답속도(잔상)와 입력 지연(인풋랙)은 다른 축 — 혼동 교정.
 * monitor-response-time 의 "반응이 아니라 번짐" 서술을 그림으로 고정합니다.
 */
function blurVsLag() {
  const W = 640;

  let body = '';
  // 축 1: 입력 지연
  body += t(16, 24, '① 입력 지연(인풋랙) — 빨리 반영되는가', { weight: 600, size: 14 });
  body += rect(16, 38, 96, 34, COLOR.soft, { stroke: COLOR.line });
  body += t(64, 59, '클릭', { anchor: 'middle', size: 12 });
  body += `<line x1="118" y1="55" x2="330" y2="55" stroke="${COLOR.accent}" stroke-width="2.5"/>`;
  body += `<polygon points="330,55 320,50 320,60" fill="${COLOR.accent}"/>`;
  body += t(224, 48, '처리·전송 시간', { anchor: 'middle', size: 11, fill: COLOR.mute });
  body += rect(336, 38, 130, 34, COLOR.soft, { stroke: COLOR.line });
  body += t(401, 59, '화면에 반영', { anchor: 'middle', size: 12 });
  body += t(480, 59, '← 모니터 처리·네트워크의 축', { size: 11, fill: COLOR.mute });

  // 축 2: 응답속도
  body += t(16, 112, '② 응답속도 — 움직임이 깨끗하게 보이는가', { weight: 600, size: 14 });
  // 움직이는 사각형 + 잔상 꼬리
  body += rect(60, 126, 34, 34, COLOR.fit, { r: 6 });
  body += rect(104, 126, 34, 34, COLOR.fit, { r: 6 });
  body += t(79, 180, '빠른 픽셀 — 깨끗', { size: 11, fill: COLOR.mute });
  const ghost = (x, o) => `<rect x="${x}" y="126" width="34" height="34" rx="6" fill="${COLOR.over}" opacity="${o}"/>`;
  body += ghost(330, 0.2) + ghost(352, 0.4) + ghost(374, 0.7);
  body += rect(396, 126, 34, 34, COLOR.over, { r: 6 });
  body += t(378, 180, '느린 픽셀 — 뒤로 끌림(잔상)', { size: 11, fill: COLOR.mute });

  body += t(16, 210, '1ms 응답속도가 "반응 빠른 모니터"를 뜻하지 않습니다 — 두 축은 따로 잽니다.', {
    weight: 600,
    size: 13,
  });

  return figure(
    '입력 지연은 클릭이 화면에 반영되는 시간의 축, 응답속도는 움직임의 잔상 축 — 서로 다른 축이다',
    W,
    222,
    body,
    '게임의 "즉각 반응"은 ①의 축이고, 스펙표의 ms 숫자는 ②의 축입니다 — 리뷰에서 두 항목이 따로 실측되는 이유입니다.'
  );
}

/**
 * 램 사용률이 높아도 여유가 있으면 조용하고, 압박은 페이징(디스크 왕복)으로 드러난다.
 * ram-usage-normal 의 "숫자가 아니라 증상" 서술을 그림으로 고정합니다.
 */
function ramPressure() {
  const W = 640;
  const barW = 380;

  const bar = (y, fillRatio, label) => {
    let b = '';
    b += rect(16, y, barW, 30, COLOR.soft, { stroke: COLOR.line });
    b += rect(16, y, barW * fillRatio, 30, COLOR.fit);
    b += t(16 + (barW * fillRatio) / 2, y + 20, label, { anchor: 'middle', fill: '#fff', size: 12, weight: 600 });
    return b;
  };

  let body = '';
  // 상태 1
  body += t(16, 24, '사용률 90% — 그런데 증상 없음', { weight: 600, size: 14 });
  body += bar(34, 0.9, '프로그램들이 쓰는 중');
  body += t(412, 54, '= 산 램이 일하는 정상 상태', { size: 12, fill: COLOR.mute });

  // 상태 2
  body += t(16, 106, '사용률 95% + 쓰려는 양이 여유를 넘음', { weight: 600, size: 14 });
  body += bar(116, 0.97, '꽉 참');
  // 디스크 왕복 화살표
  body += rect(470, 108, 150, 46, COLOR.soft, { stroke: COLOR.over });
  body += t(545, 128, '디스크', { anchor: 'middle', size: 12, weight: 600 });
  body += t(545, 145, '(페이징)', { anchor: 'middle', size: 11, fill: COLOR.mute });
  body += `<line x1="400" y1="122" x2="466" y2="122" stroke="${COLOR.over}" stroke-width="2.5"/>`;
  body += `<polygon points="466,122 456,117 456,127" fill="${COLOR.over}"/>`;
  body += `<line x1="466" y1="140" x2="400" y2="140" stroke="${COLOR.over}" stroke-width="2.5"/>`;
  body += `<polygon points="400,140 410,135 410,145" fill="${COLOR.over}"/>`;
  body += t(16, 176, '↑ 이 왕복이 시작될 때 나오는 것이 증상입니다 — 멈칫 · 디스크 급증 · 앱 튕김', {
    size: 12,
    fill: COLOR.over,
    weight: 600,
  });

  body += t(16, 206, '그래서 판정 증거는 사용률 숫자가 아니라 증상의 유무입니다.', { weight: 600, size: 13 });

  return figure(
    '램 사용률이 높아도 증상이 없으면 정상이고, 부족은 디스크 왕복(페이징)이 시작될 때 증상으로 드러난다',
    W,
    218,
    body,
    '"몇 %면 위험"이라는 선은 없습니다 — 여유를 넘는 순간이 부하에 따라 달라서, 증상이 판정 기준입니다.'
  );
}

/**
 * 온도는 숫자 하나가 아니라 거동으로 판정 — 평형 / 계속 상승 / 추세 이동.
 * gpu-temp-normal 의 판정 3기준을 시간-온도 곡선으로 고정합니다.
 */
function tempBehavior() {
  const W = 640;
  const panelW = 188;
  const gap = 20;
  const py0 = 150; // 각 패널 바닥
  const pTop = 52;

  const curve = (px0, fn, color, dash) => {
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const x = i / 30;
      pts.push(`${(px0 + 10 + x * (panelW - 24)).toFixed(1)},${(py0 - fn(x)).toFixed(1)}`);
    }
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  };
  const axes = (px0) =>
    `<line x1="${px0 + 6}" y1="${py0}" x2="${px0 + panelW - 8}" y2="${py0}" stroke="${COLOR.line}"/>` +
    `<line x1="${px0 + 6}" y1="${py0}" x2="${px0 + 6}" y2="${pTop}" stroke="${COLOR.line}"/>`;

  let body = '';
  body += t(16, 22, '같은 부하를 걸고 몇 분 — 곡선의 모양이 판정입니다', { weight: 600, size: 14 });

  // ① 평형 도달 = 정상
  const x1 = 16;
  body += axes(x1);
  body += curve(x1, (x) => 20 + 62 * (1 - Math.exp(-x * 4)), COLOR.fit);
  body += t(x1 + panelW / 2, 44, '① 오르다 멈춤 (평형)', { anchor: 'middle', size: 12, weight: 600, fill: COLOR.fit });
  body += t(x1 + panelW / 2, py0 + 18, '✅ 정상 — 냉각이 이겼습니다', { anchor: 'middle', size: 11, fill: COLOR.mute });

  // ② 계속 상승 = 쿨링 부족
  const x2 = 16 + panelW + gap;
  body += axes(x2);
  body += curve(x2, (x) => 14 + 82 * x, COLOR.over);
  body += t(x2 + panelW / 2, 44, '② 계속 오르기만', { anchor: 'middle', size: 12, weight: 600, fill: COLOR.over });
  body += t(x2 + panelW / 2, py0 + 18, '⚠️ 쿨링이 지는 중 — 개선 순서로', { anchor: 'middle', size: 11, fill: COLOR.mute });

  // ③ 추세 이동 = 먼지·서멀
  const x3 = 16 + (panelW + gap) * 2;
  body += axes(x3);
  body += curve(x3, (x) => 16 + 52 * (1 - Math.exp(-x * 4)), COLOR.fit, '5 4');
  body += curve(x3, (x) => 16 + 74 * (1 - Math.exp(-x * 4)), COLOR.over);
  body += t(x3 + panelW / 2, 44, '③ 예전보다 위로', { anchor: 'middle', size: 12, weight: 600, fill: COLOR.over });
  body += t(x3 + 52, py0 - 44, '예전', { size: 11, fill: COLOR.fit });
  body += t(x3 + 52, py0 - 82, '지금', { size: 11, fill: COLOR.over });
  body += t(x3 + panelW / 2, py0 + 18, '⚠️ 먼지·서멀 신호 — 청소부터', { anchor: 'middle', size: 11, fill: COLOR.mute });

  return figure(
    '온도 판정 — 평형 도달은 정상, 계속 상승은 쿨링 부족, 추세 상승은 먼지·서멀 신호',
    W,
    186,
    body,
    '숫자(80도 등)는 제품마다 설계가 달라 판정이 안 됩니다 — 시간축의 모양 셋이 판정 도구입니다.'
  );
}

/**
 * 평균 프레임은 같아도 간격이 다르면 체감이 다르다 — 프레임 타임 비교.
 * game-stutter-fps 의 "평균이 아니라 간격" 기둥을 그림으로 고정합니다.
 */
function framePacing() {
  const W = 640;
  const x0 = 130;
  const laneW = 470;

  const ticks = (y, xs, color) =>
    xs.map((x) => `<line x1="${(x0 + x * laneW).toFixed(1)}" y1="${y - 14}" x2="${(x0 + x * laneW).toFixed(1)}" y2="${y}" stroke="${color}" stroke-width="3"/>`).join('');

  // 위: 고른 간격 12틱 / 아래: 같은 12틱인데 가운데 큰 공백
  const even = Array.from({ length: 12 }, (_, i) => i / 11);
  const uneven = [0, 0.05, 0.1, 0.14, 0.18, 0.22, 0.27, 0.62, 0.68, 0.78, 0.89, 1];

  let body = '';
  body += t(16, 22, '같은 1초, 같은 프레임 수 — 간격이 체감을 정합니다', { weight: 600, size: 14 });

  body += t(x0 - 10, 62, '간격이 고름', { anchor: 'end', size: 12, fill: COLOR.fit, weight: 600 });
  body += `<line x1="${x0}" y1="66" x2="${x0 + laneW}" y2="66" stroke="${COLOR.line}"/>`;
  body += ticks(64, even, COLOR.fit);
  body += t(x0 + laneW, 84, '눈에는 부드러움', { anchor: 'end', size: 11, fill: COLOR.mute });

  body += t(x0 - 10, 122, '평균은 같음', { anchor: 'end', size: 12, fill: COLOR.over, weight: 600 });
  body += `<line x1="${x0}" y1="126" x2="${x0 + laneW}" y2="126" stroke="${COLOR.line}"/>`;
  body += ticks(124, uneven, COLOR.over);
  // 큰 공백 구간 표시
  const gapA = x0 + 0.27 * laneW;
  const gapB = x0 + 0.62 * laneW;
  body += `<line x1="${gapA.toFixed(1)}" y1="136" x2="${gapB.toFixed(1)}" y2="136" stroke="${COLOR.over}" stroke-dasharray="4 3"/>`;
  body += t((gapA + gapB) / 2, 152, '이 한 번의 긴 간격이 "멈칫"으로 보입니다', { anchor: 'middle', size: 11, fill: COLOR.over });

  return figure(
    '같은 평균 프레임에서 고른 간격과 널뛰는 간격의 비교 — 긴 간격 하나가 끊김으로 체감된다',
    W,
    168,
    body,
    '프레임 표시기의 숫자(초당 평균)에는 이 차이가 거의 안 잡힙니다 — 그래서 판정 도구는 평균 fps 가 아니라 프레임 타임 그래프입니다.'
  );
}

/**
 * 맞바꾸기 한 번으로 범인의 절반이 갈린다 — 격리 진단의 두 갈래.
 * dual-monitor-one-blank 의 1단계 판정을 그림으로 고정합니다.
 */
function swapDiagnosis() {
  const W = 640;

  const monitor = (x, y, label, dark) => {
    let s = rect(x, y, 92, 58, dark ? COLOR.text : COLOR.soft, { stroke: COLOR.line });
    s += rect(x + 34, y + 58, 24, 8, COLOR.line);
    s += t(x + 46, y + 34, label, { anchor: 'middle', size: 12, weight: 600, fill: dark ? '#fff' : COLOR.text });
    return s;
  };

  let body = '';
  body += t(16, 22, '두 모니터의 연결(케이블째)을 서로 바꿔 꽂으면', { weight: 600, size: 14 });

  // 갈래 1: 증상이 자리를 따라감
  body += t(16, 56, '갈래 ①', { size: 12, weight: 600, fill: COLOR.over });
  body += monitor(80, 44, 'A', false);
  body += monitor(190, 44, 'B', true);
  body += t(236, 122, '아까 그 자리(케이블·포트)가 또 캄캄', { anchor: 'middle', size: 11, fill: COLOR.mute });
  body += t(320, 66, '→', { size: 16, fill: COLOR.mute });
  body += t(345, 60, '증상이 자리를 따라감', { size: 12, weight: 600, fill: COLOR.over });
  body += t(345, 78, '모니터 무죄 — 케이블·젠더·포트 중 범인', { size: 11, fill: COLOR.mute });

  // 갈래 2: 증상이 모니터를 따라감
  body += t(16, 168, '갈래 ②', { size: 12, weight: 600, fill: COLOR.accent });
  body += monitor(80, 156, 'B', true);
  body += monitor(190, 156, 'A', false);
  body += t(126, 234, '어디에 꽂아도 그 모니터만 캄캄', { anchor: 'middle', size: 11, fill: COLOR.mute });
  body += t(320, 178, '→', { size: 16, fill: COLOR.mute });
  body += t(345, 172, '증상이 모니터를 따라감', { size: 12, weight: 600, fill: COLOR.accent });
  body += t(345, 190, '모니터 쪽 — 입력 소스·절전·고장 순서로', { size: 11, fill: COLOR.mute });

  return figure(
    '맞바꾸기 격리 진단 — 증상이 자리를 따라가면 케이블·포트, 모니터를 따라가면 모니터가 범인',
    W,
    248,
    body,
    '한 번의 맞바꾸기로 용의자 목록이 절반으로 줄어듭니다 — 설정을 뒤지기 전에 이것부터입니다.'
  );
}

/**
 * 물 쏟은 직후 3단계 — 읽기 전에 행동이 먼저인 글이라 그림으로 고정.
 * laptop-water-spill 의 응급 순서.
 */
function spillFirstAid() {
  const W = 640;
  const py = 44;
  const ph = 130;

  const panel = (x, num, title, sub) => {
    let s = rect(x, py, 190, ph, COLOR.soft, { stroke: COLOR.line });
    s += t(x + 12, py + 24, num, { weight: 700, size: 16, fill: COLOR.accent });
    s += t(x + 95, py + 50, title, { anchor: 'middle', weight: 600, size: 13 });
    s += t(x + 95, py + ph - 14, sub, { anchor: 'middle', size: 11, fill: COLOR.mute });
    return s;
  };

  let body = '';
  body += t(16, 22, '읽기 전에 이 순서부터 — 전기를 끊고, 중력을 돌립니다', { weight: 600, size: 14 });

  // ① 강제 종료
  body += panel(16, '①', '전원 버튼 길게', '강제 종료 — 저장보다 기계');
  body += `<circle cx="111" cy="118" r="16" fill="none" stroke="${COLOR.over}" stroke-width="3"/>`;
  body += `<line x1="111" y1="96" x2="111" y2="112" stroke="${COLOR.over}" stroke-width="3"/>`;

  // ② 어댑터 분리
  body += panel(225, '②', '어댑터·주변기기 분리', '충전 중이면 전기가 살아 있음');
  body += rect(295, 104, 30, 20, COLOR.text);
  body += `<line x1="325" y1="114" x2="352" y2="114" stroke="${COLOR.text}" stroke-width="3"/>`;
  body += t(362, 120, '⌁', { size: 16, fill: COLOR.over });

  // ③ ㅅ자 뒤집기
  body += panel(434, '③', 'ㅅ자로 엎어 두기', '키보드 아래가 메인보드');
  body += `<polyline points="484,124 529,96 574,124" fill="none" stroke="${COLOR.fit}" stroke-width="4" stroke-linejoin="round"/>`;

  return figure(
    '물 쏟은 직후 응급 순서 — 전원 강제 종료, 어댑터 분리, ㅅ자로 뒤집기',
    W,
    190,
    body,
    '이 셋이 끝난 다음이 닦기와 말리기입니다 — 그리고 겉이 말라 보여도 켜 보지 않는 것이 네 번째 규칙입니다.'
  );
}

/**
 * 무전원 보존의 시간 축 — 걱정 구간과 안전 구간을 한 줄로.
 * ssd-cold-storage 의 "몇 달은 과장, 몇 년은 금지" 판정 고정.
 */
function retentionTimeline() {
  const W = 640;
  const x0 = 40;
  const lineY = 96;
  const lineW = 560;

  let body = '';
  body += t(16, 22, '전원 없이 둔 SSD — 시간 축의 세 구간', { weight: 600, size: 14 });

  // 축
  body += `<line x1="${x0}" y1="${lineY}" x2="${x0 + lineW}" y2="${lineY}" stroke="${COLOR.line}" stroke-width="2"/>`;

  // 구간 1: 몇 주~몇 달 (0~35%)
  body += `<line x1="${x0}" y1="${lineY}" x2="${x0 + lineW * 0.35}" y2="${lineY}" stroke="${COLOR.fit}" stroke-width="6"/>`;
  body += t(x0 + lineW * 0.175, 66, '몇 주 ~ 몇 달', { anchor: 'middle', size: 12, weight: 600, fill: COLOR.fit });
  body += t(x0 + lineW * 0.175, lineY + 24, '걱정 구간 아님 — 공포는 과장', { anchor: 'middle', size: 11, fill: COLOR.mute });

  // 하한 마커 (~50%)
  body += `<line x1="${x0 + lineW * 0.5}" y1="${lineY - 22}" x2="${x0 + lineW * 0.5}" y2="${lineY + 10}" stroke="${COLOR.text}" stroke-dasharray="4 3"/>`;
  body += t(x0 + lineW * 0.5, lineY - 30, '업계 설계 하한 (상온 1년 수준)', { anchor: 'middle', size: 11, fill: COLOR.text });

  // 구간 2: 1년~ (35~70%)
  body += `<line x1="${x0 + lineW * 0.35}" y1="${lineY}" x2="${x0 + lineW * 0.7}" y2="${lineY}" stroke="${COLOR.accent}" stroke-width="6" stroke-dasharray="8 5"/>`;
  body += t(x0 + lineW * 0.55, lineY + 24, '꽂아서 확인·사본 갱신할 때', { anchor: 'middle', size: 11, fill: COLOR.mute });

  // 구간 3: 몇 년 (70~100%)
  body += `<line x1="${x0 + lineW * 0.7}" y1="${lineY}" x2="${x0 + lineW}" y2="${lineY}" stroke="${COLOR.over}" stroke-width="6"/>`;
  body += t(x0 + lineW * 0.85, 66, '몇 년', { anchor: 'middle', size: 12, weight: 600, fill: COLOR.over });
  body += t(x0 + lineW * 0.85, lineY + 24, 'SSD의 자리 아님 — HDD·클라우드로', { anchor: 'middle', size: 11, fill: COLOR.mute });

  // 변수 각주
  body += t(x0, 150, '※ 온도가 높을수록, 마모(TBW 소진)가 클수록 전체 축이 왼쪽으로 당겨집니다', { size: 11, fill: COLOR.mute });

  return figure(
    'SSD 무전원 보존 시간 축 — 몇 달은 안전권, 1년 언저리부터 확인 구간, 몇 년 보관은 다른 매체로',
    W,
    164,
    body,
    '정확한 경계는 셀 방식·온도·마모에 따라 달라 선이 아니라 구간으로 보는 것이 맞습니다.'
  );
}

/**
 * 케이스 방향과 그래픽카드 하중 — 세우면 매달리고 눕히면 얹힙니다.
 * pc-case-horizontal 의 "눕히기의 의외의 장점" 고정.
 */
function caseOrientation() {
  const W = 640;

  let body = '';
  body += t(16, 22, '같은 그래픽카드, 다른 하중 방향', { weight: 600, size: 13.5 });

  // 왼쪽 — 세운 케이스
  const lx = 60;
  const ly = 52;
  body += rect(lx, ly, 130, 158, 'none', { stroke: COLOR.line, r: 8 });
  body += t(lx + 65, ly - 8, '세운 케이스', { anchor: 'middle', size: 12, weight: 600 });
  // 메인보드(세로)
  body += rect(lx + 104, ly + 14, 8, 130, COLOR.soft, { stroke: COLOR.line });
  // GPU 가로로 매달림 (끝이 살짝 처진 모양은 직사각형 + 화살표로 표현)
  body += rect(lx + 18, ly + 66, 88, 16, 'none', { stroke: COLOR.over, r: 3 });
  body += t(lx + 62, ly + 77, 'GPU', { anchor: 'middle', size: 10.5, fill: COLOR.over });
  // 처짐 화살표 (카드 끝에서 아래로)
  body += `<line x1="${lx + 26}" y1="${ly + 88}" x2="${lx + 26}" y2="${ly + 112}" stroke="${COLOR.over}" stroke-width="2"/>`;
  body += `<polygon points="${lx + 22},${ly + 108} ${lx + 26},${ly + 118} ${lx + 30},${ly + 108}" fill="${COLOR.over}"/>`;
  body += t(lx + 65, ly + 178, '끝이 슬롯에 매달려 처짐', { anchor: 'middle', size: 11, fill: COLOR.mute });

  // 오른쪽 — 눕힌 케이스
  const rx = 330;
  const ry = 96;
  body += rect(rx, ry, 240, 114, 'none', { stroke: COLOR.line, r: 8 });
  body += t(rx + 120, ry - 8, '눕힌 케이스 (메인보드가 바닥)', { anchor: 'middle', size: 12, weight: 600 });
  // 메인보드(가로, 바닥)
  body += rect(rx + 24, ry + 88, 192, 8, COLOR.soft, { stroke: COLOR.line });
  // GPU 세로로 서 있음
  body += rect(rx + 104, ry + 16, 16, 72, 'none', { stroke: COLOR.fit, r: 3 });
  body += t(rx + 112, ry + 56, 'G', { anchor: 'middle', size: 10.5, fill: COLOR.fit });
  // 하중 화살표 (카드 옆에서 아래로, 슬롯 방향)
  body += `<line x1="${rx + 146}" y1="${ry + 28}" x2="${rx + 146}" y2="${ry + 66}" stroke="${COLOR.fit}" stroke-width="2"/>`;
  body += `<polygon points="${rx + 142},${ry + 62} ${rx + 146},${ry + 72} ${rx + 150},${ry + 62}" fill="${COLOR.fit}"/>`;
  body += t(rx + 120, ry + 134, '무게가 슬롯을 따라 눌리는 방향', { anchor: 'middle', size: 11, fill: COLOR.mute });

  return figure(
    '세운 케이스에서는 그래픽카드가 슬롯에 가로로 매달려 끝이 처지고, 눕힌 케이스에서는 무게가 슬롯 방향으로 실려 처짐 부담이 사라지는 구조',
    W,
    250,
    body,
    '세우면 카드가 매달리고, 눕히면 얹힙니다 — 무거운 카드에게는 눕히기가 오히려 편한 자세입니다.'
  );
}

/**
 * 주사율 혼용 — 그래픽카드가 모니터마다 따로 부치는 두 배송 주기.
 * monitor-mixed-refresh "오해부터 — 통일되지 않습니다" 고정.
 */
function mixedRefresh() {
  const W = 640;

  let body = '';
  body += t(16, 22, '한 그래픽카드, 두 개의 배송 주기', { weight: 600, size: 13.5 });

  // GPU 박스
  body += rect(40, 84, 96, 72, 'none', { stroke: COLOR.line, r: 8 });
  body += t(88, 114, 'GPU', { anchor: 'middle', size: 12.5, weight: 600 });
  body += t(88, 134, '(그래픽카드)', { anchor: 'middle', size: 10, fill: COLOR.mute });

  const lane = (y, color, label, note, n) => {
    let s = '';
    // 케이블 선
    s += `<line x1="136" y1="${y}" x2="470" y2="${y}" stroke="${color}" stroke-width="2"/>`;
    // 틱(프레임 배송)
    const span = 300;
    for (let i = 0; i < n; i++) {
      const x = 150 + (span / n) * i;
      s += `<line x1="${x}" y1="${y - 7}" x2="${x}" y2="${y + 7}" stroke="${color}" stroke-width="2"/>`;
    }
    // 모니터 박스
    s += rect(480, y - 26, 120, 52, 'none', { stroke: color, r: 6 });
    s += t(540, y - 4, label, { anchor: 'middle', size: 12, weight: 600, fill: color });
    s += t(540, y + 14, note, { anchor: 'middle', size: 10, fill: COLOR.mute });
    return s;
  };

  body += lane(102, COLOR.fit, '144Hz 모니터', '촘촘한 주기 그대로', 24);
  body += lane(150, COLOR.over, '60Hz 모니터', '성긴 주기 그대로', 10);

  body += t(300, 190, '케이블마다 각자의 주기로 부칩니다 — 낮은 쪽이 높은 쪽을 끌어내리지 않습니다', {
    anchor: 'middle',
    size: 11,
    fill: COLOR.mute,
  });

  return figure(
    '그래픽카드가 144Hz 모니터에는 촘촘한 주기로, 60Hz 모니터에는 성긴 주기로 화면을 따로 부치는 구조 — 서로 끌어내리지 않습니다',
    W,
    206,
    body,
    '두 배송이 동시에 각자 굴러가는 구조라, 60Hz를 붙여도 144Hz는 144장씩 받습니다.'
  );
}

/**
 * 멀티탭 정격 게이지 — 컴퓨터 식구는 얌전하고 전열 기기가 대식가.
 * pc-power-strip "동거인" 절 고정. (수치 미기재 — 비례만)
 */
function stripBudget() {
  const W = 640;
  const x0 = 60;
  const bw = 520;

  const gauge = (y, label, segs, note) => {
    let s = '';
    s += t(x0, y - 12, label, { size: 12, weight: 600 });
    s += rect(x0, y, bw, 26, 'none', { stroke: COLOR.line, r: 6 });
    let x = x0;
    segs.forEach(([w, color, name]) => {
      s += rect(x, y, w, 26, color, { opacity: 0.55 });
      if (name) s += t(x + w / 2, y + 17, name, { anchor: 'middle', size: 10, fill: COLOR.text });
      x += w;
    });
    // 정격 한도선
    s += `<line x1="${x0 + bw}" y1="${y - 6}" x2="${x0 + bw}" y2="${y + 32}" stroke="${COLOR.text}" stroke-width="2"/>`;
    s += t(x0 + bw, y + 46, '정격 한도', { anchor: 'end', size: 10.5, fill: COLOR.mute });
    s += t(x0, y + 46, note, { size: 10.5, fill: COLOR.mute });
    return s;
  };

  let body = '';
  body += t(16, 22, '같은 멀티탭, 다른 합계', { weight: 600, size: 13.5 });

  body += gauge(58, '컴퓨터 식구끼리', [
    [110, COLOR.fit, '본체'],
    [55, COLOR.fit, '모니터'],
    [25, COLOR.fit, ''],
  ], '공유기·스피커까지 더해도 여유가 큽니다');

  body += gauge(140, '히터가 얹히면', [
    [110, COLOR.fit, '본체'],
    [55, COLOR.fit, '모니터'],
    [25, COLOR.fit, ''],
    [310, COLOR.over, '전열 기기 하나'],
  ], '혼자서 한도의 대부분을 차지합니다 — 벽으로 분리가 정석');

  return figure(
    '멀티탭 정격 게이지 비교 — 본체·모니터·주변기기 합계는 여유가 크지만, 히터 같은 전열 기기 하나가 얹히는 순간 한도에 다다르는 구조',
    W,
    206,
    body,
    '컴퓨터 식구는 얌전한 편입니다. 합계를 위험하게 만드는 것은 대개 전열 기기 쪽입니다.'
  );
}

/**
 * 대역 함정 — 한 이름표 뒤에 숨은 두 개의 문(2.4GHz / 5GHz).
 * laptop-wifi-not-connecting "함정부터" 절 고정.
 */
function bandTrap() {
  const W = 640;

  let body = '';
  body += t(16, 22, '"같은 와이파이"의 실제 구조 — 이름표는 하나, 문은 둘', { weight: 600, size: 13.5 });

  // 공유기 + 이름표
  body += rect(40, 76, 120, 64, 'none', { stroke: COLOR.line, r: 8 });
  body += t(100, 102, '공유기', { anchor: 'middle', size: 12.5, weight: 600 });
  body += t(100, 122, '이름: 우리집WiFi', { anchor: 'middle', size: 10.5, fill: COLOR.mute });

  const lane = (y, color, name, note, dst, ok) => {
    let s = '';
    s += `<line x1="160" y1="${y}" x2="380" y2="${y}" stroke="${color}" stroke-width="2"/>`;
    s += t(270, y - 8, name, { anchor: 'middle', size: 11.5, weight: 600, fill: color });
    s += t(270, y + 16, note, { anchor: 'middle', size: 10, fill: COLOR.mute });
    s += rect(390, y - 22, 200, 44, 'none', { stroke: color, r: 6 });
    s += t(490, y - 2, dst, { anchor: 'middle', size: 11.5 });
    s += t(490, y + 14, ok, { anchor: 'middle', size: 10, fill: COLOR.mute });
    return s;
  };

  body += lane(90, COLOR.fit, '5GHz 문', '빠르고 짧은 전파', '폰 → 여기 붙어 잘 씀 ✓', '그래서 "와이파이는 정상"처럼 보임');
  body += lane(168, COLOR.over, '2.4GHz 문', '느리지만 멀리 감', '노트북 → 이 문 사정만 나쁘면?', '"같은 와이파이인데 나만 안 됨"');

  body += t(320, 218, '이름을 대역별로 갈라 내보내면(우리집WiFi_2.4 / _5) 어느 문의 문제인지 바로 갈립니다', {
    anchor: 'middle',
    size: 11,
    fill: COLOR.mute,
  });

  return figure(
    '한 와이파이 이름 뒤에 2.4GHz와 5GHz 두 대역이 숨어 있어, 기기마다 다른 대역에 붙으며 "같은 와이파이인데 한 기기만 안 되는" 그림이 되는 구조',
    W,
    234,
    body,
    '"같은 와이파이"가 실제로는 다른 문일 수 있습니다 — 이름을 갈라 보면 함정이 드러납니다.'
  );
}

/**
 * 전기→열 흐름 — 컴퓨터가 쓴 전기는 결국 전부 방의 열이 됨.
 * pc-heats-room 구조 절 고정. 쿨링은 이동 속도일 뿐 총량 불변.
 */
function heatFlow() {
  const W = 640;
  const y = 96;

  const box = (x, w, title, sub, color) => {
    let s = '';
    s += rect(x, y - 34, w, 68, 'none', { stroke: color, r: 8 });
    s += t(x + w / 2, y - 6, title, { anchor: 'middle', size: 12.5, weight: 600 });
    s += t(x + w / 2, y + 14, sub, { anchor: 'middle', size: 10.5, fill: COLOR.mute });
    return s;
  };

  const arrow = (x1, x2, label, color) => {
    let s = '';
    s += `<line x1="${x1}" y1="${y}" x2="${x2 - 10}" y2="${y}" stroke="${color}" stroke-width="3"/>`;
    s += `<polygon points="${x2 - 12},${y - 6} ${x2},${y} ${x2 - 12},${y + 6}" fill="${color}"/>`;
    s += t((x1 + x2) / 2, y - 16, label, { anchor: 'middle', size: 10.5, fill: color });
    return s;
  };

  let body = '';
  body += t(16, 22, '전기가 들어간 만큼, 열이 나옵니다', { weight: 600, size: 13.5 });

  body += box(30, 130, '벽 콘센트', '전기', COLOR.line);
  body += arrow(160, 240, '소비 전력', COLOR.fit);
  body += box(240, 150, '컴퓨터', '일하는 동안', COLOR.fit);
  body += arrow(390, 470, '같은 양의 열', COLOR.over);
  body += box(470, 140, '방', '열의 종착지', COLOR.over);

  body += t(320, 172, '쿨러·팬 강화는 부품→방으로 옮기는 속도를 높일 뿐 — 방이 받는 총량은 그대로입니다', {
    anchor: 'middle',
    size: 11,
    fill: COLOR.mute,
  });
  body += t(320, 192, '방 온도의 손잡이는 둘뿐: 전기를 덜 쓰거나(총량↓), 열을 방 밖으로(환기)', {
    anchor: 'middle',
    size: 11,
    fill: COLOR.mute,
  });

  return figure(
    '벽에서 끌어 쓴 전기가 컴퓨터를 거쳐 같은 양의 열로 방에 쌓이는 흐름 — 쿨링 강화는 이동 속도만 바꾸고 총량은 바꾸지 못하는 구조',
    W,
    208,
    body,
    '컴퓨터는 쓰는 전력만큼의 난로입니다 — 본체만 시원하게 만드는 방법이 없는 이유입니다.'
  );
}

/**
 * 데스크탑에는 하나의 수명이 없다 — 부품별 시계.
 * desktop-lifespan 의 핵심 프레임: 소모품 계열은 시계가 돌고(교체 신호 있음),
 * 반영구 계열은 고장보다 성능 은퇴가 먼저. 막대 길이는 전부 동일 —
 * 부품 간 수명 비교로 읽히지 않게 의도적으로 맞춤.
 */
function componentClocks() {
  const W = 640;
  const x0 = 24;
  const barX = 150;
  const barW = 330;

  const row = (y, name, note, fill) =>
    t(x0, y + 14, name, { size: 12.5, weight: 600 }) +
    rect(barX, y, barW, 20, fill, { r: 10 }) +
    t(barX + barW + 12, y + 14, note, { size: 10.5, fill: COLOR.mute });

  let b = '';
  b += t(x0, 26, '한 대의 컴퓨터, 부품마다 따로 도는 시계', { weight: 600, size: 14 });

  b += t(x0, 54, '소모품 계열 — 시계가 돕니다 (각자 교체 신호가 있음)', {
    size: 11.5, weight: 600, fill: COLOR.over,
  });
  b += row(64, '파워', '콘덴서 노화', COLOR.over);
  b += row(92, '팬', '베어링 마모 — 소리', COLOR.over);
  b += row(120, 'HDD', '기계식 — 딸깍=백업 먼저', COLOR.over);
  b += row(148, 'SSD', '쓰기 수명(TBW)', COLOR.over);

  b += t(x0, 198, '반영구 계열 — 고장보다 은퇴가 먼저', {
    size: 11.5, weight: 600, fill: COLOR.accent,
  });
  b += row(208, 'CPU · 램', '성능 은퇴 = 용도가 정함', COLOR.fit);

  return figure(
    '데스크탑의 부품별 시계 — 소모품 계열과 반영구 계열',
    W, 250, b,
    '하나의 수명이 아니라 부품별 시계 — 낡은 시계만 갈아 끼우면 컴퓨터는 계속 삽니다. 막대 길이는 비교가 아닙니다.'
  );
}

/**
 * 본체 찌릿의 두 갈래 — 정전기(사람→케이스, 1회 방전)와
 * 누설 전류(파워→케이스, 접지 유무가 체감을 가름).
 * pc-static-shock 의 핵심 판정 고정. 전류 방향을 화살표 텍스트로 표기.
 */
function shockTwoPaths() {
  const W = 640;

  const box = (x, y, w, label, color) =>
    rect(x, y, w, 30, 'none', { stroke: color, r: 8 }) +
    t(x + w / 2, y + 20, label, { anchor: 'middle', size: 12, weight: 600 });

  let b = '';
  b += t(24, 26, '갈래 ① 한 번 "톡" — 정전기', { weight: 600, size: 13, fill: COLOR.accent });
  b += box(24, 40, 110, '건조한 몸', COLOR.line);
  b += t(150, 60, '→ 순간 1회 방전', { size: 11, fill: COLOR.mute });
  b += box(268, 40, 90, '케이스', COLOR.line);
  b += t(24, 96, '범인은 컴퓨터가 아니라 환경(건조·마찰) — 기기·사람 모두 실질 무해', { size: 11, fill: COLOR.mute });

  b += t(24, 136, '갈래 ② 계속 저릿 — 누설 전류', { weight: 600, size: 13, fill: COLOR.over });
  b += box(24, 150, 90, '파워', COLOR.line);
  b += t(126, 170, '→ 미세 전류', { size: 11, fill: COLOR.mute });
  b += box(216, 150, 90, '케이스', COLOR.line);
  b += t(320, 163, '→ 접지 있음: 땅으로 (아무 느낌 없음)', { size: 11, fill: COLOR.fit });
  b += t(320, 183, '→ 접지 없음: 사람으로 (만질 때마다 저릿)', { size: 11, weight: 600, fill: COLOR.over });
  b += t(24, 216, '지속 저릿 = 접지가 끊겨 있다는 신호 — 접지 콘센트 직결로 재현 여부부터', { size: 11, fill: COLOR.mute });

  return figure(
    '본체 찌릿의 두 갈래 — 정전기와 누설 전류',
    W, 232, b,
    '한 번 톡이면 정전기(환경), 계속 저릿이면 누설 전류(접지 확인 신호)입니다.'
  );
}

/**
 * 공유기 노화의 지문 — 재부팅 즉효약이 듣는 간격이 짧아지는 추세.
 * router-lifespan 의 "연식이 아니라 신호" 판정 고정. 막대는 간격(길수록 건강).
 */
function rebootTrend() {
  const W = 640;
  const x0 = 150;
  const rows = [
    ['첫해', 420, '몇 달에 한 번, 혹은 안 함', COLOR.fit],
    ['그다음', 280, '한 달에 한 번쯤', COLOR.fit],
    ['요즘', 140, '일주일을 못 감', COLOR.over],
    ['지금', 60, '이틀마다 껐다 켬', COLOR.over],
  ];
  let b = '';
  b += t(24, 26, '재부팅 사이의 간격 — 이 막대가 짧아지는 추세가 노화의 지문', { weight: 600, size: 13.5 });
  rows.forEach(([label, w, note, color], i) => {
    const y = 44 + i * 34;
    b += t(24, y + 15, label, { size: 12, weight: 600 });
    b += rect(x0, y, w, 20, color, { r: 10 });
    b += t(x0 + w + 10, y + 15, note, { size: 10.5, fill: COLOR.mute });
  });
  b += t(24, 196, '한 번의 재부팅은 청소(정상) — 간격이 계속 짧아지면 소프트웨어 청소로 안 풀리는 쪽입니다', { size: 11, fill: COLOR.mute });
  return figure(
    '공유기 재부팅 간격의 단축 추세 — 노화의 지문',
    W, 212, b,
    '즉효약이 듣는 간격이 계속 짧아지는 추세가 하드웨어 노화 신호입니다. 막대 길이는 예시입니다.'
  );
}

/**
 * 팬은 원인이 아니라 온도의 통역사 — 온도 구간별 팬의 말.
 * laptop-fan-noise 핵심 프레임 고정. 마지막 행은 예외(고장 신호).
 */
function fanInterpreter() {
  const W = 640;
  const rows = [
    ['서늘함', '팬 정지 (0팬 구간)', '무음이 정상인 설계가 흔함', COLOR.fit],
    ['따뜻함', '천천히 돎', '평상시의 소리', COLOR.fit],
    ['뜨거움', '빠르게 돎', '열이 많다는 통역 — 출처를 찾을 것', COLOR.over],
  ];
  let b = '';
  b += t(24, 26, '온도 → 팬의 말 (팬 속도는 온도를 따라갑니다)', { weight: 600, size: 13.5 });
  rows.forEach(([temp, fan, note, color], i) => {
    const y = 42 + i * 40;
    b += rect(24, y, 96, 26, 'none', { stroke: color, r: 8 });
    b += t(72, y + 17, temp, { anchor: 'middle', size: 12, weight: 600 });
    b += t(134, y + 17, '→', { size: 12, fill: COLOR.mute });
    b += rect(158, y, 150, 26, color, { r: 8 });
    b += t(233, y + 17, fan, { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
    b += t(322, y + 17, note, { size: 10.5, fill: COLOR.mute });
  });
  b += t(24, 186, '⚠ 예외 — 뜨거운데 팬이 무음: 통역사 결근(팬 고장 갈래), 점검 대상', {
    size: 11.5, weight: 600, fill: COLOR.over,
  });
  return figure(
    '팬은 온도의 통역사 — 온도 구간별 정상 동작과 예외',
    W, 202, b,
    '팬 소리는 원인이 아니라 열 상태의 보고입니다. 뜨거운데 무음인 조합만 고장 신호입니다.'
  );
}

/**
 * 청소 후 안 켜짐 — 움직인 것들의 점검 사다리 (아래에서 위로).
 * pc-wont-boot-after-cleaning 의 순서 고정. 물기 갈래는 별도 표기.
 */
function cleaningLadder() {
  const W = 640;
  const steps = [
    ['0', '스위치·플러그', '파워 뒷면 O/I · 벽 · 멀티탭 · 모니터 입력'],
    ['1', '전원 케이블 2가닥', '24핀 메인 + CPU 보조(8핀) 끝까지'],
    ['2', '램 재장착', '뺐다가 좌우 딸깍 — 화면 안 나옴의 단골 1위'],
    ['3', 'GPU·프런트 패널', '카드 재장착 + 보조전원 / PWR SW 선'],
  ];
  let b = '';
  b += t(24, 26, '점검 사다리 — 허무한 것부터 순서대로', { weight: 600, size: 13.5 });
  steps.forEach(([n, name, note], i) => {
    const y = 42 + i * 38;
    b += rect(24, y, 30, 26, COLOR.accent, { r: 8 });
    b += t(39, y + 17, n, { anchor: 'middle', size: 12.5, weight: 600, fill: '#fff' });
    b += rect(64, y, 170, 26, 'none', { stroke: COLOR.line, r: 8 });
    b += t(149, y + 17, name, { anchor: 'middle', size: 12, weight: 600 });
    b += t(248, y + 17, note, { size: 10.5, fill: COLOR.mute });
  });
  b += t(24, 208, '⚠ 물기·습기가 있었다면 — 이 사다리보다 완전 건조가 먼저입니다', {
    size: 11.5, weight: 600, fill: COLOR.over,
  });
  return figure(
    '청소 후 미부팅 점검 사다리 — 스위치부터 램·GPU까지',
    W, 224, b,
    '대부분 부품 고장이 아니라 풀린 접촉입니다. 각 단계 후 켜보고, 켜지면 거기서 끝.'
  );
}

/**
 * 모니터의 끝 세 갈래 — 노화(서서히)/고장(사건)/은퇴(요구 변화).
 * monitor-lifespan 의 판정 구조 고정.
 */
function monitorThreeEnds() {
  const W = 640;
  const col = (x, title, lines, color) => {
    let s = rect(x, 44, 190, 26, color, { r: 8 });
    s += t(x + 95, 61, title, { anchor: 'middle', size: 12.5, weight: 600, fill: '#fff' });
    lines.forEach((ln, i) => {
      s += t(x + 8, 92 + i * 20, ln, { size: 10.5, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '모니터의 끝은 세 갈래 — 성격이 전부 다릅니다', { weight: 600, size: 13.5 });
  b += col(24, '노화 — 서서히', [
    '백라이트가 어두워지고',
    '색이 누래짐',
    '새 화면 옆에서야 보임',
    '→ 정상 경로, 고장 아님',
  ], COLOR.fit);
  b += col(225, '고장 — 사건', [
    '세로줄 · 잦은 깜빡임',
    '안 켜짐 · 전원 불안정',
    '나이와 무관하게 발생',
    '→ 격리 후 남으면 실질적 끝',
  ], COLOR.over);
  b += col(426, '은퇴 — 요구 변화', [
    '해상도·주사율 세대 상승',
    '고장 없이 교체됨',
    '실제 교체 사유의 다수',
    '→ 보조 모니터로 2막',
  ], COLOR.accent);
  return figure(
    '모니터 수명의 세 갈래 — 노화·고장·은퇴',
    W, 180, b,
    '통설 연수가 산포하는 이유 — 세 갈래 중 무엇을 "끝"으로 세느냐가 사람마다 달라서입니다.'
  );
}

/**
 * 티어링의 구조 — 모니터가 위→아래로 그리는 도중 GPU가 프레임을 교체,
 * 경계선 위아래가 다른 장면이 됨. screen-tearing 핵심 고정.
 */
function tearingSplit() {
  const W = 640;
  const mx = 40, mw = 260, my = 44, mh = 150;
  let b = '';
  b += t(24, 26, '그리는 도중 장면이 바뀌면 — 경계선이 곧 찢김입니다', { weight: 600, size: 13.5 });
  b += rect(mx, my, mw, 62, COLOR.fit, { r: 0 });
  b += rect(mx, my + 62, mw, mh - 62, COLOR.over, { r: 0 });
  b += rect(mx, my, mw, mh, 'none', { stroke: COLOR.line, r: 8 });
  b += t(mx + mw / 2, my + 36, '옛 장면 (그리다 만 부분)', { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
  b += t(mx + mw / 2, my + 106, '새 장면 (교체 후 부분)', { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
  b += `<line x1="${mx - 8}" y1="${my + 62}" x2="${mx + mw + 8}" y2="${my + 62}" stroke="${COLOR.text}" stroke-width="2" stroke-dasharray="6 4"/>`;
  b += t(mx + mw + 14, my + 66, '← 찢김 경계선', { size: 11, weight: 600 });
  b += t(360, 70, '모니터: 위→아래 한 줄씩, 정해진 박자로', { size: 11, fill: COLOR.mute });
  b += t(360, 92, 'GPU: 준비되는 대로 새 장면을 밀어 넣음', { size: 11, fill: COLOR.mute });
  b += t(360, 126, '처방 = 박자 맞추기', { size: 11.5, weight: 600 });
  b += t(360, 146, '· 수직동기 — GPU가 모니터를 기다림', { size: 10.5, fill: COLOR.mute });
  b += t(360, 164, '· 가변주사율 — 모니터가 GPU에 맞춤', { size: 10.5, fill: COLOR.mute });
  return figure(
    '티어링의 구조 — 그리는 도중의 장면 교체',
    W, 214, b,
    '한 화면에 두 장면이 섞인 상태입니다. 고장이 아니라 동기화 설정의 영역입니다.'
  );
}


/**
 * 장기 방치 후 재가동의 두 단골 — 시계 초기화(코인 배터리)와
 * 부팅 실패(접점 사다리). pc-long-storage "방치 무죄 + 단골 둘" 고정.
 */
function storageTwoCulprits() {
  const W = 640;
  const col = (x, head, headColor, lines, verdict, verdictColor) => {
    let s = rect(x, 44, 280, 26, headColor, { r: 8 });
    s += t(x + 140, 61, head, { anchor: 'middle', size: 12.5, weight: 600, fill: '#fff' });
    lines.forEach((ln, i) => {
      s += t(x + 10, 92 + i * 20, ln, { size: 10.5, fill: COLOR.mute });
    });
    s += rect(x, 148, 280, 24, 'transparent', { r: 8, stroke: verdictColor });
    s += t(x + 140, 164, verdict, { anchor: 'middle', size: 11, weight: 600, fill: verdictColor });
    return s;
  };
  let b = '';
  b += t(24, 26, '몇 달 만에 켠 날, 문제가 난다면 대개 이 둘입니다', { weight: 600, size: 13.5 });
  b += col(30, '시계·설정이 초기화됐다', COLOR.soft, [
    '날짜가 엉뚱한 과거로',
    '바이오스 설정이 초기값으로',
    '범인: 보드 위 코인 배터리 소모',
  ], '고장 아님 — 소모품 교체 사안', COLOR.fit);
  b += col(330, '아예 켜지지 않는다', COLOR.soft, [
    '전원 케이블·멀티탭부터 바깥쪽 확인',
    '다음이 접점(램·케이블) 재장착',
    '익숙하지 않으면 여기서 점검 의뢰',
  ], '부품 사망 단정은 사다리 끝에서', COLOR.over);
  return figure(
    '재가동의 두 단골 — 배터리와 접점',
    W, 200, b,
    '방치라는 시간이 아니라 재가동 순간의 두 단골 — 둘 다 정체가 있고 대처가 있습니다.'
  );
}


/**
 * USB 허브의 전력 나눠 쓰기 — 무전원 허브는 포트 하나의 전력을 분배,
 * 유전원 허브는 어댑터로 따로 공급. usb-hub-power 구조 고정.
 */
function hubPowerSplit() {
  const W = 640;
  let b = '';
  b += t(24, 26, '무전원 허브 — 포트 하나의 전기를 넷이 나눕니다', { weight: 600, size: 13 });
  b += rect(30, 40, 90, 30, COLOR.soft, { r: 8 });
  b += t(75, 59, '본체 포트', { anchor: 'middle', size: 11, weight: 600 });
  b += '<line x1="120" y1="55" x2="170" y2="55" stroke="var(--line)" stroke-width="2"/>';
  b += rect(170, 40, 70, 30, COLOR.soft, { r: 8 });
  b += t(205, 59, '허브', { anchor: 'middle', size: 11, weight: 600 });
  const devices = [
    ['키보드', COLOR.fit, '충분'],
    ['마우스', COLOR.fit, '충분'],
    ['USB 메모리', COLOR.fit, '충분'],
    ['외장하드(모터)', COLOR.over, '부족 → 끊김'],
  ];
  devices.forEach((d, i) => {
    const y = 92 + i * 30;
    b += `<line x1="205" y1="70" x2="280" y2="${y + 10}" stroke="var(--line)" stroke-width="1.5"/>`;
    b += rect(280, y, 130, 22, 'transparent', { r: 6, stroke: d[1] });
    b += t(345, y + 15, d[0], { anchor: 'middle', size: 10.5, fill: d[1] });
    b += t(420, y + 15, d[2], { size: 10.5, fill: d[1] });
  });
  b += t(24, 226, '유전원 허브 — 어댑터가 전기를 따로 공급해 이 한계가 풀립니다', {
    weight: 600, size: 12, fill: COLOR.accent,
  });
  return figure(
    'USB 허브는 전기를 나눠 쓰는 멀티탭입니다',
    W, 244, b,
    '저전력 기기는 나눠 받아도 충분하지만, 모터를 돌리는 외장하드부터 몫이 모자랍니다.'
  );
}


/**
 * 공유기 직결 비교 — 직결은 표준 구성이지만 공유기가 하던 세 가지 일
 * (나눠 쓰기·문지기·내부망)이 사라짐. modem-direct-connection 고정.
 */
function routerThreeJobs() {
  const W = 640;
  let b = '';
  b += t(24, 26, '공유기를 빼면 — 속도가 아니라 "세 가지 일"이 사라집니다', { weight: 600, size: 13 });
  // 왼쪽: 공유기 경유
  b += t(30, 52, '공유기 경유 (기본 구성)', { size: 11.5, weight: 600, fill: COLOR.fit });
  b += rect(30, 62, 74, 26, COLOR.soft, { r: 7 });
  b += t(67, 79, '모뎀', { anchor: 'middle', size: 10.5 });
  b += '<line x1="104" y1="75" x2="128" y2="75" stroke="var(--line)" stroke-width="2"/>';
  b += rect(128, 62, 74, 26, COLOR.fit, { r: 7 });
  b += t(165, 79, '공유기', { anchor: 'middle', size: 10.5, weight: 600, fill: '#fff' });
  ['컴퓨터', '폰·TV', '프린터·NAS'].forEach((d, i) => {
    const y = 108 + i * 26;
    b += `<line x1="165" y1="88" x2="220" y2="${y + 9}" stroke="var(--line)" stroke-width="1.5"/>`;
    b += rect(220, y, 86, 20, 'transparent', { r: 6, stroke: COLOR.line });
    b += t(263, y + 14, d, { anchor: 'middle', size: 10, fill: COLOR.mute });
  });
  // 오른쪽: 직결
  b += t(370, 52, '모뎀 직결 (역시 표준)', { size: 11.5, weight: 600, fill: COLOR.accent });
  b += rect(370, 62, 74, 26, COLOR.soft, { r: 7 });
  b += t(407, 79, '모뎀', { anchor: 'middle', size: 10.5 });
  b += '<line x1="444" y1="75" x2="468" y2="75" stroke="var(--line)" stroke-width="2"/>';
  b += rect(468, 62, 86, 26, 'transparent', { r: 7, stroke: COLOR.accent });
  b += t(511, 79, '컴퓨터 1대', { anchor: 'middle', size: 10.5, fill: COLOR.accent });
  const lost = ['나눠 쓰기 사라짐 — 다른 기기 인터넷 불가', '문지기 사라짐 — 방화벽 확인 필수', '내부망 사라짐 — 기기 공유 불가'];
  lost.forEach((ln, i) => {
    b += t(370, 116 + i * 20, '· ' + ln, { size: 10, fill: COLOR.over });
  });
  b += t(24, 202, '속도: 기가 이하 요금제에선 두 구성의 체감 차이 없음(통설)', { size: 10.5, fill: COLOR.mute });
  return figure(
    '공유기 경유 vs 모뎀 직결 — 잃는 것은 속도가 아닙니다',
    W, 220, b,
    '직결도 표준 구성입니다 — 판정 기준은 속도가 아니라 공유기의 세 가지 일이 나에게 필요한가입니다.'
  );
}


/**
 * 윈도우 업데이트의 두 단계 — 받는 단계(끊어도 무방)와 갈아끼우는
 * 단계(위험 구간, 단 자동 롤백 안전망). windows-update-force-shutdown 고정.
 */
function updateTwoPhases() {
  const W = 640;
  let b = '';
  b += t(24, 26, '같은 "업데이트"지만 두 단계의 무게가 다릅니다', { weight: 600, size: 13 });
  // 1단계
  b += rect(30, 44, 270, 26, COLOR.fit, { r: 8 });
  b += t(165, 61, '① 받는 단계 (윈도우 쓰는 중)', { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
  ['뒤에서 파일 다운로드·준비만 함', '아직 아무것도 안 바꿈', '→ 이때 꺼도 무방 — 다음에 이어받음'].forEach((ln, i) => {
    b += t(38, 90 + i * 19, ln, { size: 10.5, fill: COLOR.mute });
  });
  // 2단계
  b += rect(340, 44, 270, 26, COLOR.over, { r: 8 });
  b += t(475, 61, '② 갈아끼우는 단계 ("구성 중 N%")', { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
  ['재부팅 후 전용 화면에서 파일 교체 중', '전원 끊기면 어중간한 상태 위험', '→ "끄지 마세요"는 이 구간의 경고'].forEach((ln, i) => {
    b += t(348, 90 + i * 19, ln, { size: 10.5, fill: COLOR.mute });
  });
  // 안전망
  b += rect(30, 158, 580, 26, 'transparent', { r: 8, stroke: COLOR.accent });
  b += t(320, 175, '안전망: 사고가 나도 다음 부팅에서 "변경 사항 취소 중" — 자동 롤백이 대개 되돌립니다 (보험이지 면허 아님)', {
    anchor: 'middle', size: 10.5, fill: COLOR.accent,
  });
  return figure(
    '업데이트의 두 단계 — 위험은 한 구간에만 있습니다',
    W, 200, b,
    '받는 단계는 끊어도 이어받고, 갈아끼우는 단계만 전원이 끊기면 안 되는 구간입니다.'
  );
}


/**
 * 시계가 틀리는 세 모양 — 슬금슬금(동기화)·켤 때마다 과거(배터리)·
 * 몇 시간 단위(시간대/듀얼부팅). pc-clock-wrong 갈래 고정.
 */
function clockThreeShapes() {
  const W = 640;
  const col = (x, head, lines, verdict, color) => {
    let s = rect(x, 44, 190, 40, COLOR.soft, { r: 8 });
    s += t(x + 95, 61, head[0], { anchor: 'middle', size: 11.5, weight: 600 });
    s += t(x + 95, 77, head[1], { anchor: 'middle', size: 11.5, weight: 600 });
    lines.forEach((ln, i) => {
      s += t(x + 8, 106 + i * 18, ln, { size: 10, fill: COLOR.mute });
    });
    s += rect(x, 152, 190, 24, 'transparent', { r: 8, stroke: color });
    s += t(x + 95, 168, verdict, { anchor: 'middle', size: 10.5, weight: 600, fill: color });
    return s;
  };
  let b = '';
  b += t(24, 26, '어떻게 틀리는지가 곧 갈래입니다', { weight: 600, size: 13.5 });
  b += col(24, ['몇 분씩', '슬금슬금 어긋남'], [
    '내부 시계의 자연스러운 오차',
    '맞춰줄 동기화가 안 도는 상태',
  ], '동기화 켜기 · 지금 동기화', COLOR.fit);
  b += col(225, ['껐다 켜면', '몇 년 전으로'], [
    '꺼진 동안 시계를 지키는',
    '코인 배터리가 소모됨',
  ], '배터리 교체 사안 (고장 아님)', COLOR.accent);
  b += col(426, ['정확히 몇 시간', '단위로 어긋남'], [
    '시계가 아니라 해석의 문제',
    '시간대 설정 · 듀얼부팅',
  ], '시간대 확인 · 기준 통일', COLOR.over);
  return figure(
    '시계가 틀리는 세 모양 — 범인이 전부 다릅니다',
    W, 192, b,
    '모양만 보면 갈래가 하나로 좁혀지고, 세 갈래 모두 처방이 가볍습니다.'
  );
}


/**
 * 켜졌다 꺼짐의 갈림 — 한 번 후 정상 부팅(램 점호=정상 가능) vs
 * 무한 반복(전원→접점→설정 사다리). pc-turns-off-then-on 고정.
 */
function offOnFork() {
  const W = 640;
  let b = '';
  b += t(24, 26, '기준은 하나 — 결국 정상 부팅에 도달하는가', { weight: 600, size: 13.5 });
  b += rect(230, 40, 180, 26, COLOR.soft, { r: 8 });
  b += t(320, 57, '켜짐 → 툭 꺼짐 → 다시 켜짐', { anchor: 'middle', size: 11, weight: 600 });
  b += '<line x1="280" y1="66" x2="165" y2="92" stroke="var(--line)" stroke-width="1.5"/>';
  b += '<line x1="360" y1="66" x2="475" y2="92" stroke="var(--line)" stroke-width="1.5"/>';
  // 왼쪽: 정상 도달
  b += rect(30, 92, 270, 26, COLOR.fit, { r: 8 });
  b += t(165, 109, '한두 번 뒤 정상 부팅 도달', { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
  ['램 점호(메모리 트레이닝)일 확률 높음', 'XMP·설정 변경·정전 직후라면 더 그렇습니다', '→ 정상 동작 — 부품 상하지 않음'].forEach((ln, i) => {
    b += t(38, 138 + i * 19, ln, { size: 10.5, fill: COLOR.mute });
  });
  // 오른쪽: 반복
  b += rect(340, 92, 270, 26, COLOR.over, { r: 8 });
  b += t(475, 109, '반복만 하고 화면까지 못 감', { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
  ['진단 갈래 — 순서대로:', '① 전원(파워 노화·용량·벽 직결) ② 접점(재장착)', '③ 설정(XMP 끄기·CMOS 리셋)'].forEach((ln, i) => {
    b += t(348, 138 + i * 19, ln, { size: 10.5, fill: COLOR.mute });
  });
  return figure(
    '한 번이면 정상, 반복이면 사다리',
    W, 210, b,
    '같은 이름으로 불리는 두 증상 — 정상 부팅 도달 여부가 갈림길입니다.'
  );
}


/**
 * 트리플 모니터 확인 3단계 — 포트 수 → 동시 출력 상한 → 대역폭.
 * triple-monitor-setup "포트만 세면 반만 맞다" 고정.
 */
function tripleCheckFunnel() {
  const W = 640;
  const step = (x, num, head, sub, color) => {
    let s = rect(x, 52, 180, 26, color, { r: 8 });
    s += t(x + 90, 69, num + ' ' + head, { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 96 + i * 17, ln, { size: 9.8, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '"포트 세 개 있으면 됩니다"는 반만 맞는 답입니다', { weight: 600, size: 13 });
  b += step(24, '①', '포트 수 세기', ['카드 뒷면 HDMI·DP', '요즘 카드는 3~4개', '전부 카드 쪽에 꽂기'], COLOR.fit);
  b += '<line x1="204" y1="65" x2="228" y2="65" stroke="var(--line)" stroke-width="2"/>';
  b += step(228, '②', '동시 출력 상한', ['포트 수 ≠ 출력 수일 수', '있음 — 사양표의', '"최대 디스플레이 수" 확인'], COLOR.accent);
  b += '<line x1="408" y1="65" x2="432" y2="65" stroke="var(--line)" stroke-width="2"/>';
  b += step(432, '③', '해상도 조합', ['FHD·QHD 셋은 대개 무난', '4K·고주사율 조합부터', '지원 조합 확인 영역'], COLOR.over);
  b += t(24, 172, '셋 다 통과 못 하면 → 우회로: 내장 그래픽 출력 · DP 데이지체인(MST) · USB 어댑터', { size: 10.5, fill: COLOR.mute });
  return figure(
    '모니터 3대의 확인 3단계',
    W, 190, b,
    '포트 수는 시작일 뿐 — 동시 출력 상한과 해상도 조합까지 봐야 계산이 끝납니다.'
  );
}


/**
 * 침대 위 노트북 — 딱딱한 바닥(흡기 생존) vs 이불 위(막힘+열 재흡입).
 * laptop-on-bed "막힌 구멍이 죄" 고정.
 */
function bedIntakeBlock() {
  const W = 640;
  let b = '';
  b += t(24, 26, '같은 노트북, 다른 바닥 — 숨구멍의 운명이 갈립니다', { weight: 600, size: 13 });
  // 왼쪽: 책상/판
  b += t(30, 52, '딱딱한 바닥 (책상·트레이·책)', { size: 11.5, weight: 600, fill: COLOR.fit });
  b += rect(30, 64, 250, 18, COLOR.soft, { r: 6 });
  b += t(155, 77, '노트북', { anchor: 'middle', size: 10.5 });
  b += '<line x1="30" y1="96" x2="280" y2="96" stroke="var(--line)" stroke-width="3"/>';
  b += t(30, 114, '바닥과 틈 → 찬 공기가 들어올 길이 있음', { size: 10, fill: COLOR.mute });
  b += t(30, 132, '→ 팬 정상 · 성능 유지', { size: 10.5, weight: 600, fill: COLOR.fit });
  // 오른쪽: 이불
  b += t(360, 52, '이불·매트리스 위', { size: 11.5, weight: 600, fill: COLOR.over });
  b += rect(360, 64, 250, 18, COLOR.soft, { r: 6 });
  b += t(485, 77, '노트북', { anchor: 'middle', size: 10.5 });
  b += '<path d="M360 92 Q385 84 410 92 T460 92 T510 92 T560 92 T610 92" fill="none" stroke="var(--line)" stroke-width="3"/>';
  b += t(360, 114, '푹신함이 흡기구를 막고 배출열을 품음', { size: 10, fill: COLOR.mute });
  b += t(360, 132, '→ 팬 최대 → 스로틀링(항복)', { size: 10.5, weight: 600, fill: COLOR.over });
  b += t(24, 166, '처방은 판 하나 — 이불과 노트북 사이를 끊는 딱딱한 받침이면 숨구멍이 살아납니다', { size: 10.5, fill: COLOR.accent });
  return figure(
    '침대가 아니라 막힌 구멍이 죄입니다',
    W, 184, b,
    '노트북 다수는 바닥·측면 흡기 — 푹신한 표면은 구멍을 막고 열을 되돌려 보냅니다.'
  );
}

/**
 * 게임 중 "신호 없음" — 살아 있는 시스템과 끊긴 신호 길, 용의자 셋.
 * monitor-no-signal-gaming "소리가 나면 용의자는 셋" 고정.
 */
function signalPathSuspects() {
  const W = 640;
  let b = '';
  b += t(24, 26, '본체는 살아 있는데 화면만 죽었다 — 신호가 지나는 길을 봅니다', { weight: 600, size: 13 });
  // 생존 확인 배지
  b += rect(24, 44, 180, 26, COLOR.fit, { r: 8 });
  b += t(114, 61, '팬 회전 · 게임 소리 지속', { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
  b += t(24, 88, '= 전원·시스템 생존 — 용의선상에서 제외', { size: 10.5, fill: COLOR.mute });
  // 신호 경로: 카드 → 케이블 → 모니터
  const stop = (x, label, num, sub) => {
    let s = rect(x, 108, 170, 26, COLOR.over, { r: 8 });
    s += t(x + 85, 125, num + ' ' + label, { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 152 + i * 17, ln, { size: 9.8, fill: COLOR.mute });
    });
    return s;
  };
  b += stop(24, '길: 케이블·커넥터', '①', ['다른 케이블·포트·모니터', '교차 실험이 가장 싼 배제', '각도 따라 오락가락=접촉']);
  b += '<line x1="194" y1="121" x2="218" y2="121" stroke="var(--line)" stroke-width="2"/>';
  b += stop(218, '전기: 부하 순간 전압', '②', ['게임 부하 순간에만 끊김', '파워 나이·용량·보조전원', '체결까지가 이 갈래']);
  b += '<line x1="388" y1="121" x2="412" y2="121" stroke="var(--line)" stroke-width="2"/>';
  b += stop(412, '카드: 내장으로 격리', '③', ['보드 포트에 꽂아 재현', '내장은 멀쩡+카드만 끊김', '= 카드 쪽 확정']);
  b += t(24, 218, '순서의 이유 — 돈 드는 결론(카드·파워 교체)을 맨 뒤로 미루는 배치입니다', { size: 10.5, fill: COLOR.mute });
  return figure(
    '"신호 없음" 용의자 셋 — 싼 것부터',
    W, 236, b,
    '소리로 생존을 확인했다면 남은 길은 카드 출력→케이블→모니터 — 케이블·전기·카드 순으로 배제합니다.'
  );
}

/**
 * 게임 중 이상 4가족 지도 — 증상의 얼굴로 갈래를 가르는 분기.
 * pc-freeze-sound-loop 마무리 "이웃 지도" 고정.
 */
function gameIssueFamily() {
  const W = 640;
  const cell = (x, y, head, sub, color, headFill) => {
    let s = rect(x, y, 296, 26, color, { r: 8, stroke: COLOR.line });
    s += t(x + 148, y + 17, head, { anchor: 'middle', size: 11.5, weight: 600, fill: headFill || '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 8, y + 44 + i * 16, ln, { size: 9.8, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '게임 중 이상 — 증상의 얼굴이 곧 갈래입니다', { weight: 600, size: 13 });
  b += cell(24, 44, '순간 멈칫했다 돌아옴', ['끊김(스터터) 갈래', '평균 프레임이 아니라 간격 문제'], COLOR.fit);
  b += cell(330, 44, '화면만 꺼짐 · 소리는 계속', ['"신호 없음" 갈래', '신호 길(카드→케이블→모니터)만 단절'], COLOR.accent);
  b += cell(24, 122, '통째로 꺼짐 · 소리도 정적', ['게임 중 꺼짐 갈래', '전원 계통(보호 동작·전압) 무게'], COLOR.over);
  b += cell(330, 122, '화면·소리·입력 다 얼어붙음', ['프리징 갈래 — 이 글', '드르륵 반복음 = 시스템 전체 정지'], COLOR.soft, COLOR.text);
  b += t(24, 206, '판정 기준은 둘 — 소리가 계속 나는가, 저절로 돌아오는가', { size: 10.5, fill: COLOR.mute });
  return figure(
    '게임 중 이상 4갈래 지도',
    W, 224, b,
    '멈칫·화면만·통째·전부 — 얼굴만 정확히 읽어도 판정의 절반입니다.'
  );
}

/**
 * 스위치 채터링 — 건강한 접점(신호 1회) vs 닳은 접점(붙었다 떨어짐 반복).
 * mouse-double-click "한 번 누름이 여러 번으로" 고정.
 */
function switchChattering() {
  const W = 640;
  let b = '';
  b += t(24, 26, '같은 "한 번 클릭" — 접점 상태가 신호를 가릅니다', { weight: 600, size: 13 });
  // 왼쪽: 건강한 접점
  b += rect(24, 44, 280, 26, COLOR.fit, { r: 8 });
  b += t(164, 61, '건강한 접점', { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
  // 신호 파형: 낮음 - 높음(한 덩어리) - 낮음
  b += '<path d="M 40 130 L 90 130 L 90 96 L 230 96 L 230 130 L 288 130" fill="none" stroke="var(--fig-fit)" stroke-width="2.5"/>';
  b += t(160, 90, '누름 = 신호 한 덩어리', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += t(164, 152, '→ 클릭 1회로 등록', { anchor: 'middle', size: 10.5, fill: COLOR.mute });
  // 오른쪽: 닳은 접점
  b += rect(336, 44, 280, 26, COLOR.over, { r: 8 });
  b += t(476, 61, '닳거나 오염된 접점', { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
  // 파형: 떨림 — 두 덩어리로 갈라짐
  b += '<path d="M 352 130 L 392 130 L 392 96 L 448 96 L 448 130 L 462 130 L 462 96 L 540 96 L 540 130 L 600 130" fill="none" stroke="var(--fig-over)" stroke-width="2.5"/>';
  b += t(476, 90, '누름 중 순간적으로 떨어졌다 붙음', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += t(476, 152, '→ 아주 빠른 두 번 클릭 = 더블클릭으로 등록', { anchor: 'middle', size: 10.5, fill: COLOR.mute });
  b += t(24, 182, '드래그 중 놓침도 같은 원리 — 누르고 있는 신호가 순간 끊기는 것입니다', { size: 10.5, fill: COLOR.mute });
  return figure(
    '채터링 — 접점의 떨림이 더블클릭이 되는 길',
    W, 200, b,
    '한 번의 누름이 신호 두 덩어리로 갈라지면, 컴퓨터에겐 빠른 더블클릭과 구분되지 않습니다.'
  );
}

/**
 * 화면 모드의 무대 구조 — 독점(화면 통째) vs 테두리 없는 창(한 무대의 창).
 * game-fullscreen-borderless "무대가 다릅니다" 고정.
 */
function screenModeStage() {
  const W = 640;
  let b = '';
  b += t(24, 26, '같은 "꽉 찬 화면" — 무대에 선 방식이 다릅니다', { weight: 600, size: 13 });
  // 왼쪽: 독점 — 모니터 사각형을 게임이 통째로 채움
  b += t(164, 50, '전체 화면 (독점)', { anchor: 'middle', size: 11.5, weight: 600 });
  b += rect(44, 60, 240, 130, COLOR.soft, { r: 10, stroke: COLOR.line });
  b += rect(52, 68, 224, 114, COLOR.fit, { r: 6 });
  b += t(164, 128, '게임', { anchor: 'middle', size: 13, weight: 700, fill: '#fff' });
  b += t(164, 206, '화면 출력을 통째로 넘겨받음', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += t(164, 222, '끼어들 것 없음 · 나갔다 오는 길이 무거움', { anchor: 'middle', size: 10, fill: COLOR.mute });
  // 오른쪽: 테두리 없는 창 — 바탕화면 무대 위에 게임 창 + 뒤의 다른 창들
  b += t(476, 50, '테두리 없는 창', { anchor: 'middle', size: 11.5, weight: 600 });
  b += rect(356, 60, 240, 130, COLOR.soft, { r: 10, stroke: COLOR.line });
  b += rect(478, 74, 96, 40, COLOR.mute, { r: 4 });
  b += t(526, 98, '다른 창', { anchor: 'middle', size: 9.5, fill: '#fff' });
  b += rect(368, 70, 200, 112, COLOR.accent, { r: 6, stroke: COLOR.line });
  b += t(468, 130, '게임 (화면 크기의 창)', { anchor: 'middle', size: 11.5, weight: 700, fill: '#fff' });
  b += t(476, 206, '바탕화면 무대 위의 큰 창일 뿐', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += t(476, 222, '왕래가 즉각적 · 무대를 독점하진 못함', { anchor: 'middle', size: 10, fill: COLOR.mute });
  return figure(
    '독점이냐 한 무대냐 — 화면 모드의 실체',
    W, 240, b,
    '알트탭·듀얼 모니터에서의 차이는 전부 이 무대 구조 하나에서 따라 나옵니다.'
  );
}

/**
 * 부팅 3구간 타임라인 — 구간별 주체와 용의자.
 * pc-slow-boot "시계부터" 고정.
 */
function bootThreeSegments() {
  const W = 640;
  const seg = (x, w, color, head, sub) => {
    let s = rect(x, 64, w, 26, color, { r: 8 });
    s += t(x + w / 2, 81, head, { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 108 + i * 16, ln, { size: 9.6, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '스톱워치 하나로 용의자가 갈립니다', { weight: 600, size: 13 });
  b += t(24, 50, '전원 버튼', { size: 10, fill: COLOR.mute });
  b += t(238, 50, '제조사 로고', { size: 10, fill: COLOR.mute });
  b += t(420, 50, '로그인 화면', { size: 10, fill: COLOR.mute });
  b += t(616, 50, '실사용', { anchor: 'end', size: 10, fill: COLOR.mute });
  b += seg(24, 190, COLOR.over, '① 로고 전 = 펌웨어', ['주변기기 점검 대기 · 부팅', '순서 허탕 · 메모리 점호', '→ 다 뽑고 켜보기가 격리']);
  b += seg(222, 190, COLOR.accent, '② 로고~로그인 = 디스크', ['HDD의 구조적 느림(SSD 처방)', '"업데이트 구성 중"은 기다리기', '빠른 시작 켜고/끄고 실험']);
  b += seg(420, 196, COLOR.fit, '③ 로그인 뒤 = 줄서기', ['시작 프로그램 정리("높음"부터)', '런처·동기화·메신저 단골', '→ 켠 뒤 느려짐 글과 공유']);
  b += t(24, 172, '교차 도구: 작업 관리자 "마지막 BIOS 시간" = ①구간의 길이 (표시되는 버전에서)', { size: 10.5, fill: COLOR.mute });
  return figure(
    '부팅 3구간 — 어디서 머무나',
    W, 190, b,
    '로고 전은 하드웨어, 로고에서 로그인까지는 디스크와 윈도우, 로그인 뒤는 시작 프로그램의 시간입니다.'
  );
}

/**
 * 녹화 3단계 파이프라인 — 인코딩 담당자 분기(CPU vs 전용 회로).
 * game-recording-fps-drop "압축을 누가 하느냐" 고정.
 */
function recordingPipeline() {
  const W = 640;
  let b = '';
  b += t(24, 26, '녹화가 하는 일 셋 — 게임과 다투는 건 압축입니다', { weight: 600, size: 13 });
  // 3단계 흐름
  b += rect(24, 44, 150, 26, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(99, 61, '① 받기 (캡처)', { anchor: 'middle', size: 11, weight: 600, fill: COLOR.text });
  b += '<line x1="174" y1="57" x2="198" y2="57" stroke="var(--line)" stroke-width="2"/>';
  b += rect(198, 44, 190, 26, COLOR.accent, { r: 8 });
  b += t(293, 61, '② 압축 (인코딩) ← 갈림길', { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
  b += '<line x1="388" y1="57" x2="412" y2="57" stroke="var(--line)" stroke-width="2"/>';
  b += rect(412, 44, 150, 26, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(487, 61, '③ 저장 (디스크)', { anchor: 'middle', size: 11, weight: 600, fill: COLOR.text });
  // 분기: 소프트웨어 vs 하드웨어
  b += '<line x1="255" y1="70" x2="150" y2="96" stroke="var(--line)" stroke-width="1.5"/>';
  b += '<line x1="330" y1="70" x2="470" y2="96" stroke="var(--line)" stroke-width="1.5"/>';
  b += rect(30, 96, 250, 26, COLOR.over, { r: 8 });
  b += t(155, 113, '소프트웨어 인코딩 = CPU가', { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
  ['게임과 CPU를 나눠 씀 → 프레임 하락', '녹화 켜면 CPU 급등이 지문'].forEach((ln, i) => {
    b += t(38, 140 + i * 17, ln, { size: 10, fill: COLOR.mute });
  });
  b += rect(350, 96, 250, 26, COLOR.fit, { r: 8 });
  b += t(475, 113, '하드웨어 인코딩 = 전용 회로가', { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
  ['게임 연산과 분리 → 영향 작음', '그래픽카드의 전용 인코더 이용'].forEach((ln, i) => {
    b += t(358, 140 + i * 17, ln, { size: 10, fill: COLOR.mute });
  });
  b += t(24, 192, '③에서 끊기면 저장 갈래 — 높은 비트레이트 + 하드디스크/꽉 찬 SSD 조합을 의심', { size: 10.5, fill: COLOR.mute });
  return figure(
    '압축의 담당자가 프레임을 가릅니다',
    W, 210, b,
    '같은 녹화라도 압축을 CPU가 하면 게임과 다투고, 전용 회로가 하면 비켜 갑니다.'
  );
}

/**
 * 인터넷 순단 — 두 번 가르기(범위→층) 격리 트리.
 * internet-random-disconnect "두 번만 자르면" 고정.
 */
function disconnectTwoCuts() {
  const W = 640;
  let b = '';
  b += t(24, 26, '끊길 때 두 가지만 확인하면 용의자가 남습니다', { weight: 600, size: 13 });
  // 1차 분기
  b += rect(220, 42, 200, 26, COLOR.accent, { r: 8 });
  b += t(320, 59, '① 다른 기기도 같이 끊기나?', { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
  b += '<line x1="280" y1="68" x2="150" y2="96" stroke="var(--line)" stroke-width="1.5"/>';
  b += '<line x1="360" y1="68" x2="490" y2="96" stroke="var(--line)" stroke-width="1.5"/>';
  // 왼쪽: 내 기기만
  b += rect(40, 96, 220, 26, COLOR.fit, { r: 8 });
  b += t(150, 113, '내 기기만 → 기기~공유기 사이', { anchor: 'middle', size: 10.5, weight: 600, fill: '#fff' });
  ['유선: 재체결 → 다른 포트 → 케이블 교체', '랜카드 절전(전원 관리) 끄기', '무선: 유선으로 며칠 격리'].forEach((ln, i) => {
    b += t(48, 142 + i * 17, ln, { size: 9.8, fill: COLOR.mute });
  });
  // 오른쪽: 온 집 → 2차 분기
  b += rect(380, 96, 220, 26, COLOR.over, { r: 8 });
  b += t(490, 113, '온 집 → ② 공유기 앞? 뒤?', { anchor: 'middle', size: 10.5, weight: 600, fill: '#fff' });
  ['공유기 핑 생존+외부만 끊김 = 회선', '  → 시각 기록 → 통신사 (직결 실험)', '공유기 핑부터 무응답 = 공유기', '  → 재부팅으로 잠시 낫다 재발 = 노후'].forEach((ln, i) => {
    b += t(388, 142 + i * 17, ln, { size: 9.8, fill: COLOR.mute });
  });
  b += t(24, 222, '도구: 공유기 주소·외부 주소로 연속 핑을 띄워 두고 끊김 순간을 봅니다', { size: 10.5, fill: COLOR.mute });
  return figure(
    '순단의 두 번 가르기 — 범위, 그다음 층',
    W, 240, b,
    '내 기기만이면 기기 쪽, 온 집이면 핑으로 공유기 앞뒤를 가릅니다 — 후보가 두셋으로 줄어듭니다.'
  );
}

/**
 * 주사율 목록 = 길의 최저 체급 — 세 관문(단자→케이블→모니터 포트).
 * monitor-144hz-not-working "목록은 길이 실어온 조합" 고정.
 */
function refreshPathGate() {
  const W = 640;
  const gate = (x, head, sub, color) => {
    let s = rect(x, 52, 180, 26, color, { r: 8 });
    s += t(x + 90, 69, head, { anchor: 'middle', size: 11.5, weight: 600, fill: '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 96 + i * 16, ln, { size: 9.8, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '설정 목록은 모니터의 능력이 아니라, 이 길의 최저 체급입니다', { weight: 600, size: 13 });
  b += gate(24, '① 카드 단자', ['DP가 무난한 기본값', '구형 단자는 상한이 낮음'], COLOR.fit);
  b += '<line x1="204" y1="65" x2="228" y2="65" stroke="var(--line)" stroke-width="2"/>';
  b += gate(228, '② 케이블', ['규격 미달이 흔한 범인', '동봉 케이블이 안전한 출발'], COLOR.accent);
  b += '<line x1="408" y1="65" x2="432" y2="65" stroke="var(--line)" stroke-width="2"/>';
  b += gate(432, '③ 모니터 포트', ['포트별 지원이 다른 제품 존재', 'OSD의 DP 버전·활성 스위치'], COLOR.over);
  b += t(24, 152, '셋 중 하나라도 144를 못 실으면 → 목록에는 60만 남습니다 (+ 드라이버가 목록을 만드는 쪽)', { size: 10.5, fill: COLOR.mute });
  return figure(
    '잃어버린 144를 찾는 세 관문',
    W, 170, b,
    '카드 단자 → 케이블 → 모니터 포트 — 가장 약한 관문이 주사율 목록의 상한을 정합니다.'
  );
}

/**
 * 완전 무반응 — 전기 길 바깥→안 격리 사다리.
 * pc-no-power "바깥에서 안으로 자릅니다" 고정.
 */
function powerPathLadder() {
  const W = 640;
  const step = (x, y, w, label, color, fill) => {
    let s = rect(x, y, w, 24, color, { r: 7, stroke: COLOR.line });
    s += t(x + w / 2, y + 16, label, { anchor: 'middle', size: 10.5, weight: 600, fill: fill || '#fff' });
    return s;
  };
  let b = '';
  b += t(24, 26, '전기가 오는 길 — 바깥의 허무한 범인부터 자릅니다', { weight: 600, size: 13 });
  b += step(24, 44, 108, '벽 콘센트', COLOR.soft, COLOR.text);
  b += '<line x1="132" y1="56" x2="152" y2="56" stroke="var(--line)" stroke-width="2"/>';
  b += step(152, 44, 108, '멀티탭', COLOR.fit);
  b += '<line x1="260" y1="56" x2="280" y2="56" stroke="var(--line)" stroke-width="2"/>';
  b += step(280, 44, 108, '전원 케이블', COLOR.fit);
  b += '<line x1="388" y1="56" x2="408" y2="56" stroke="var(--line)" stroke-width="2"/>';
  b += step(408, 44, 100, '뒷면 스위치', COLOR.fit);
  b += '<line x1="508" y1="56" x2="528" y2="56" stroke="var(--line)" stroke-width="2"/>';
  b += step(528, 44, 88, '파워·버튼', COLOR.over);
  const notes = [
    ['벽 직결로 멀티탭 통째 격리 · 다른 기기로 콘센트 생존 확인', 64],
    ['케이블 양끝 재체결 · 여분(모니터용과 같은 규격)으로 교체 실험', 84],
    ['0/1 스위치가 0으로 밀린 사고 — 청소·이사 뒤의 단골', 104],
    ['경계 의식: 케이블 뽑고 버튼 수 초 길게(방전) → 재연결', 124],
    ['남으면 안쪽 — 간헐=버튼 배선 / 상시=파워 (분해 금물, 교차 장착·점검)', 144],
  ];
  notes.forEach(([ln, y]) => { b += t(24, y + 26, '· ' + ln, { size: 10.2, fill: COLOR.mute }); });
  return figure(
    '완전 무반응의 격리 사다리',
    W, 190, b,
    '드라이버를 잡기 전에 끝나는 경우가 많은 순서 — 바깥부터 안쪽으로.'
  );
}

function wakeRollcall() {
  const W = 640;
  const dev = (x, label, ok) => {
    let s = rect(x, 58, 128, 30, ok ? COLOR.fit : COLOR.over, { r: 8 });
    s += t(x + 64, 77, `${label} ${ok ? '✓' : '✗'}`, { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
    return s;
  };
  let b = '';
  b += t(24, 26, '절전 복귀 = 장치들의 점호 — 하나가 늦잠 자면 그 장치만 없는 아침', { weight: 600, size: 12.5 });
  b += t(24, 46, '복귀 신호', { size: 10, fill: COLOR.mute });
  b += dev(24, 'CPU·시스템', true);
  b += dev(178, '화면', true);
  b += dev(332, '네트워크', true);
  b += dev(486, '오디오 (늦잠)', false);
  b += t(24, 112, '늦잠 잔 장치만 다시 깨우면 됩니다 — 재부팅은 과잉 처방', { size: 11, weight: 600, fill: COLOR.text });
  const steps = ['① 기본 출력 장치 재확인', '② 경로 물리 리셋 (모니터 껐다 켜기 · USB 재연결)', '③ 장치 관리자: 사용 안 함 → 사용 (재점호)', '④ Windows Audio 서비스 재시작'];
  steps.forEach((ln, i) => {
    b += t(36, 134 + i * 18, ln, { size: 10.5, fill: COLOR.mute });
  });
  b += t(24, 216, '자주 재발하면: USB 전원 관리 해제 + 드라이버 갱신, 또는 절전 대신 "디스플레이 끄기만"', { size: 10, fill: COLOR.mute });
  return figure(
    '절전 복귀 점호 — 늦잠 잔 장치 깨우기',
    W, 228, b,
    '복귀는 스위치 하나가 아니라 장치별 점호라, 재부팅으로 돌아오는 증상은 늦잠 잔 장치 하나만 깨우면 됩니다.'
  );
}

function pingSpikeZones() {
  const W = 640;
  const zone = (x, w, color, head, sub) => {
    let s = rect(x, 64, w, 26, color, { r: 8 });
    s += t(x + w / 2, 81, head, { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 108 + i * 16, ln, { size: 9.6, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '핑이 지나는 세 구간 — 튀는 정황이 구간을 고릅니다', { weight: 600, size: 13 });
  b += t(24, 50, '내 컴퓨터', { size: 10, fill: COLOR.mute });
  b += t(240, 50, '집 안', { size: 10, fill: COLOR.mute });
  b += t(430, 50, '집 밖', { size: 10, fill: COLOR.mute });
  b += zone(24, 190, COLOR.accent, '① 컴퓨터 안', ['백그라운드 다운로드·업데이트', '런처·동기화가 몰래 받는 중', '→ 게임만 켠 상태와 비교']);
  b += zone(222, 190, COLOR.over, '② 집 안 (무선·혼잡)', ['와이파이 간섭·거리 = 변동', '다른 기기·업로드가 길 점유', '→ 유선 직결이 격리 실험']);
  b += zone(420, 196, COLOR.fit, '③ 집 밖 (경로·시간대)', ['특정 게임만 = 그 서버 경로', '저녁만 = 혼잡 시간대 정황', '→ 기록 들고 문의가 처방']);
  b += t(24, 172, '판정 도구: 게임 내 핑 표시 + 공유기·외부 주소 연속 핑 — 언제·어디까지 튀는지 기록', { size: 10.5, fill: COLOR.mute });
  return figure(
    '게임 핑 튐 — 구간별 용의자',
    W, 190, b,
    '핑은 컴퓨터 안, 집 안, 집 밖 세 구간을 지나고, 튀는 정황(어느 게임·어느 시간·유선 여부)이 어느 구간인지 알려줍니다.'
  );
}

function ramDetectFork() {
  const W = 640;
  const box = (x, y, w, h, color, head, sub, headFill) => {
    let s = rect(x, y, w, 24, color, { r: 7 });
    s += t(x + w / 2, y + 16, head, { anchor: 'middle', size: 10.5, weight: 600, fill: headFill || '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 8, y + 42 + i * 15, ln, { size: 9.4, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '먼저 물을 것: 어느 숫자가 절반인가', { weight: 600, size: 13 });
  b += rect(200, 40, 240, 24, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(320, 56, '작업 관리자 → 메모리', { anchor: 'middle', size: 10.5, weight: 600, fill: COLOR.text });
  b += t(170, 84, '"설치된 RAM"부터 절반이면 ↙', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += t(470, 84, '↘ 설치는 다 잡히는데 "사용 가능"만 적으면', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += box(24, 100, 290, 96, COLOR.over, '하드웨어 층 — 슬롯·접촉·모듈', ['한 장씩 · 슬롯 바꿔 꽂는 격리 실험', '재장착·단자 확인 (조심스럽게)', '바이오스 초기화·업데이트가 마지막 수']);
  b += box(330, 100, 286, 96, COLOR.accent, '예약 층 — 윈도우가 잡아둠', ['하드웨어 예약: 내장그래픽 공유 몫', 'msconfig "최대 메모리" 체크 함정', '수 GB 예약은 정상 범위인 경우']);
  return figure(
    '램 인식 판정 — 숫자 두 개의 갈림',
    W, 212, b,
    '설치된 RAM 자체가 모자라면 하드웨어 층(슬롯·접촉·모듈), 설치는 다 잡히는데 사용 가능만 적으면 예약 층입니다.'
  );
}

function cursorThreeMotions() {
  const W = 640;
  const col = (x, w, color, head, sub) => {
    let s = rect(x, 56, w, 26, color, { r: 8 });
    s += t(x + w / 2, 73, head, { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 100 + i * 16, ln, { size: 9.6, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '움직임의 모양이 용의자를 고릅니다', { weight: 600, size: 13 });
  b += col(24, 190, COLOR.fit, '잘게 떨림', ['표면·센서 갈래', '유리·반사 표면, 센서 이물', '→ 패드 깔기 + 센서 확인']);
  b += col(222, 190, COLOR.over, '휙 건너뜀', ['무선·간섭 갈래', '배터리 저하 · 동글 거리', '→ 무선 끊김 판정 순서로']);
  b += col(420, 196, COLOR.accent, '조종당하듯 움직임', ['이중 입력부터 배제', '터치패드 · 남은 수신기 · 펜', '→ 다 껐는데도면 보안 점검']);
  b += t(24, 172, '공통 첫 수: 다른 표면 + 다른 마우스로 맞바꾸기 — 마우스 죄인지부터 확정', { size: 10.5, fill: COLOR.mute });
  return figure(
    '저절로 움직이는 커서 — 모양 3갈래',
    W, 190, b,
    '잘게 떨리면 표면·센서, 휙 건너뛰면 무선·간섭, 목적 있게 움직이면 이중 입력을 배제한 뒤 보안 점검 순서입니다.'
  );
}

function usbVisibilityLadder() {
  const W = 640;
  const stage = (x, w, color, head, sub, headFill) => {
    let s = rect(x, 78, w, 26, color, { r: 8 });
    s += t(x + w / 2, 95, head, { anchor: 'middle', size: 10.5, weight: 600, fill: headFill || '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 4, 122 + i * 15, ln, { size: 9.2, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, 'USB가 화면에 뜨기까지 지나는 층', { weight: 600, size: 13 });
  b += t(24, 48, '"뚜둥" 연결음 = 여기까지 통과 ─────┐', { size: 10.5, fill: COLOR.accent, weight: 600 });
  b += stage(24, 142, COLOR.soft, '① 물리·전원', ['포트 · 케이블 · 허브 전원', '소리도 안 나면 이 층', '→ 포트·케이블 격리'], COLOR.text);
  b += stage(176, 142, COLOR.fit, '② 감지 (연결음)', ['윈도우가 "꽂혔다" 인지', '소리 반복 = 접촉·전원', '→ 뒷면 직결·허브 제거']);
  b += stage(328, 142, COLOR.over, '③ 드라이버', ['장치 관리자 노란 표시', '"알 수 없는 장치" 갈래', '→ 제거 후 재연결']);
  b += stage(480, 136, COLOR.accent, '④ 표시 (문자)', ['디스크 관리에서 확인', '문자 미할당 = 단골', '→ 문자 할당 (포맷 금지)']);
  b += t(24, 186, '소리는 나는데 안 보인다 = ①·②는 무죄 — ③·④에서만 찾으면 됩니다', { size: 10.5, fill: COLOR.mute });
  return figure(
    'USB 표시 사다리 — 연결음의 의미',
    W, 198, b,
    '연결음은 물리·전원과 감지 층을 통과했다는 신호라, 소리는 나는데 안 보이면 드라이버·표시 층에서만 범인을 찾으면 됩니다.'
  );
}

function echoDirection() {
  const W = 640;
  const panel = (x, color, head, sub) => {
    let s = rect(x, 56, 290, 26, color, { r: 8 });
    s += t(x + 145, 73, head, { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 8, 100 + i * 16, ln, { size: 9.6, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '울림의 방향이 새는 곳을 가리킵니다 (반직관 주의)', { weight: 600, size: 13 });
  b += panel(24, COLOR.over, '내 귀에 내 목소리가 울림', ['새는 곳: 상대 쪽', '상대의 스피커 소리가', '상대의 마이크로 되들어감', '→ 상대가 헤드셋을 쓰면 해결']);
  b += panel(326, COLOR.accent, '상대가 "네 소리 울려"라고 함', ['새는 곳: 내 쪽', '내 스피커 소리가', '내 마이크로 되들어감', '→ 내가 헤드셋을 쓰면 해결']);
  b += t(24, 180, '공통 원리: 에코 = 스피커 소리가 마이크로 되들어가는 유출 — 유출이 폭주하면 하울링(삐—)', { size: 10.5, fill: COLOR.mute });
  return figure(
    '에코 방향 판정 — 누구 쪽에서 새나',
    W, 192, b,
    '내 목소리가 나에게 울려 들리면 상대 쪽 유출, 상대가 울린다고 하면 내 쪽 유출입니다 — 새는 쪽이 헤드셋을 쓰는 것이 구조적 해결입니다.'
  );
}

function gpuDetectDepth() {
  const W = 640;
  const step = (x, w, color, head, sub, headFill) => {
    let s = rect(x, 70, w, 24, color, { r: 7 });
    s += t(x + w / 2, 86, head, { anchor: 'middle', size: 10, weight: 600, fill: headFill || '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 4, 112 + i * 15, ln, { size: 9.2, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '첫 질문: 장치 관리자에 어디까지 보이는가', { weight: 600, size: 13 });
  b += t(24, 48, '얕음 ◀', { size: 10, fill: COLOR.mute });
  b += t(616, 48, '▶ 깊음', { anchor: 'end', size: 10, fill: COLOR.mute });
  b += step(24, 142, COLOR.over, '흔적도 없음', ['하드웨어 층', '보조 전원 · 재장착 ·', '슬롯 · 바이오스 순서']);
  b += step(176, 142, COLOR.accent, '"알 수 없는 장치"', ['드라이버 층', '존재는 보임 — 제거 후', '재설치가 정석']);
  b += step(328, 142, COLOR.fit, '잡혔는데 안 씀', ['선택 층', '케이블 꽂은 위치 ·', 'GPU 선택 설정']);
  b += step(480, 136, COLOR.soft, '됐다 안 됐다', ['간헐 = 물리 정황', '접촉 · 보조 전원 쪽', '무게 — 재장착부터'], COLOR.text);
  b += t(24, 176, '보이는 깊이가 깊을수록 범인은 소프트웨어 쪽 — 흔적도 없으면 윈도우는 무죄입니다', { size: 10.5, fill: COLOR.mute });
  return figure(
    '그래픽카드 인식 — 보이는 깊이 4단',
    W, 188, b,
    '장치 관리자에 어디까지 보이는지가 층을 고릅니다 — 흔적도 없으면 하드웨어, 이름을 모르면 드라이버, 잡혔는데 안 쓰면 선택의 문제입니다.'
  );
}

function wifiElimination() {
  const W = 640;
  const chip = (x, y, w, label, ok) => {
    let s = rect(x, y, w, 24, ok ? COLOR.fit : COLOR.over, { r: 8 });
    s += t(x + w / 2, y + 16, label, { anchor: 'middle', size: 10.5, weight: 600, fill: '#fff' });
    return s;
  };
  let b = '';
  b += t(24, 26, '"폰은 되는데" — 그 한마디가 지워 주는 용의자들', { weight: 600, size: 13 });
  b += t(24, 52, '증거: 같은 와이파이에 폰이 멀쩡히 붙어 잘 씀', { size: 10.5, fill: COLOR.mute });
  b += chip(24, 66, 130, '통신사 회선 무죄', true);
  b += chip(168, 66, 130, '공유기 광역 무죄', true);
  b += chip(312, 66, 150, '동네 인터넷 장애 무죄', true);
  b += t(24, 116, '남는 용의자 — 노트북 쪽 층 + 대역 함정', { size: 11.5, weight: 600, fill: COLOR.text });
  const rows = [
    ['목록에 아예 안 뜸', '대역 함정(5GHz 도달·이름 합침) · 무선 스위치 · 드라이버'],
    ['붙는데 "인터넷 없음"', '연결 층 통과 — IP·DNS 층, 네트워크 재설정이 정공법'],
    ['쓰다 보면 끊겼다 붙음', '절전 갈래 — 어댑터 전원 관리 해제'],
  ];
  rows.forEach((r, i) => {
    b += t(36, 140 + i * 18, r[0], { size: 10, weight: 600, fill: COLOR.accent });
    b += t(210, 140 + i * 18, r[1], { size: 9.8, fill: COLOR.mute });
  });
  b += t(24, 204, '심화: 폰 핫스팟에 노트북을 붙여 보면 — 붙으면 노트북 무죄, 안 붙으면 노트북 확정', { size: 10.5, fill: COLOR.mute });
  return figure(
    '와이파이 소거 판정 — 폰이 증인',
    W, 216, b,
    '폰이 같은 와이파이를 잘 쓴다는 사실이 회선·공유기를 소거해 주고, 남는 용의자는 노트북 층과 대역 함정뿐입니다.'
  );
}

function writeCacheTradeoff() {
  const W = 640;
  const panel = (x, color, head, sub) => {
    let s = rect(x, 56, 290, 26, color, { r: 8 });
    s += t(x + 145, 73, head, { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 8, 100 + i * 16, ln, { size: 9.6, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '내 디스크의 정책이 답을 정합니다 (장치 관리자 → 디스크 → 정책)', { weight: 600, size: 12.5 });
  b += panel(24, COLOR.fit, '빠른 제거 (요즘 기본값)', ['쓰기 캐시 없이 바로바로 기록', '속도는 양보, 뽑기는 관대', '전송 중만 아니면 그냥 뽑아도', '문제 확률 낮음 (버전에 따라)']);
  b += panel(326, COLOR.over, '향상된 성능 (캐시 사용)', ['모아뒀다 쓰는 만큼 빠름', '화면의 "복사 완료"를 믿으면 안 됨', '→ 안전 제거가 마지막 기록을', '   마무리하는 필수 절차']);
  b += t(24, 186, '공통 예외: 전송 중(LED 깜빡임·복사 창)에는 어느 쪽이든 뽑지 않기 · 외장 HDD는 회전 부품이라 안전 제거 권장', { size: 10, fill: COLOR.mute });
  return figure(
    '안전 제거 논쟁 — 쓰기 캐시가 가른다',
    W, 198, b,
    '빠른 제거 정책이면 전송 중만 피하면 되고, 향상된 성능(캐시)이면 안전 제거가 마지막 기록을 마무리하는 필수 절차입니다.'
  );
}

function biosLostRoad() {
  const W = 640;
  const box = (x, y, w, color, head, sub, headFill) => {
    let s = rect(x, y, w, 24, color, { r: 7 });
    s += t(x + w / 2, y + 16, head, { anchor: 'middle', size: 10.5, weight: 600, fill: headFill || '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, y + 42 + i * 15, ln, { size: 9.4, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '바이오스 화면 = 고장이 아니라 "어디로 가야 하죠?"', { weight: 600, size: 13 });
  b += rect(200, 40, 240, 24, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(320, 56, '바이오스에서 내 디스크가 보이나?', { anchor: 'middle', size: 10.5, weight: 600, fill: COLOR.text });
  b += t(150, 86, '안 보임 ↙', { anchor: 'middle', size: 10.5, fill: COLOR.mute });
  b += t(490, 86, '↘ 보임', { anchor: 'middle', size: 10.5, fill: COLOR.mute });
  b += box(24, 98, 290, COLOR.over, '물리 갈래 — 짐이 사라짐', ['케이블 양끝 재체결 · 재장착', '다른 포트 실험 → 그래도 없으면', '디스크 자신 갈래 (데이터 우선)']);
  b += box(330, 98, 286, COLOR.fit, '길 안내 갈래 — 짐은 무사', ['부팅 순서 1순위 = 윈도우 디스크', '부팅 항목(부트로더) 복구 갈래', '→ 파일은 대개 무사합니다']);
  b += t(24, 186, '매번 반복 + 시계·설정까지 초기화 = 코인 배터리(CMOS) 소모 — 제3의 갈래', { size: 10.5, fill: COLOR.mute });
  return figure(
    '바이오스로 빠질 때 — 길 잃음 판정',
    W, 198, b,
    '바이오스에 내 디스크가 보이면 길 안내(부팅 순서·부트로더) 문제라 데이터는 대개 무사하고, 안 보이면 물리 갈래부터입니다.'
  );
}

function wrongMonitorHandles() {
  const W = 640;
  const handle = (x, w, color, head, sub) => {
    let s = rect(x, 78, w, 26, color, { r: 8 });
    s += t(x + w / 2, 95, head, { anchor: 'middle', size: 10.5, weight: 600, fill: '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 122 + i * 15, ln, { size: 9.4, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '전체화면 게임은 윈도우의 "주 디스플레이"를 따라갑니다', { weight: 600, size: 12.5 });
  b += rect(24, 40, 180, 26, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(114, 57, '게임 → 주 모니터로', { anchor: 'middle', size: 10.5, weight: 600, fill: COLOR.text });
  b += t(220, 57, '→ 그래서 손잡이는 게임이 아니라 윈도우 쪽부터', { size: 10.5, fill: COLOR.mute });
  b += handle(24, 190, COLOR.fit, '① 주 모니터 변경 (근본)', ['디스플레이 설정 →', '"주 모니터로 만들기"', '새 창 기본 위치도 따라옴']);
  b += handle(226, 190, COLOR.accent, '② 창모드 전환 (당장)', ['Alt+Enter 류로 창모드 →', '원하는 화면으로 끌고 가기', '→ 다시 전체화면']);
  b += handle(428, 188, COLOR.over, '③ 게임 내 선택 (예외)', ['특정 게임만 엉뚱하면', '그 게임의 디스플레이', '선택 옵션이 우선']);
  return figure(
    '게임이 엉뚱한 모니터에 — 손잡이 셋',
    W, 198, b,
    '전체화면 게임은 주 디스플레이를 따르므로 주 모니터 변경이 근본 처방이고, 창모드 전환과 게임 내 선택이 보조 손잡이입니다.'
  );
}

function cursorAliveClue() {
  const W = 640;
  const chip = (x, y, w, label, ok) => {
    let s = rect(x, y, w, 24, ok ? COLOR.fit : COLOR.over, { r: 8 });
    s += t(x + w / 2, y + 16, `${label} ${ok ? '✓' : '✗'}`, { anchor: 'middle', size: 10.5, weight: 600, fill: '#fff' });
    return s;
  };
  let b = '';
  b += t(24, 26, '커서가 보이고 움직인다 — 그것만으로 확정되는 것들', { weight: 600, size: 13 });
  b += chip(24, 44, 138, '화면 신호·케이블', true);
  b += chip(176, 44, 130, '그래픽 출력', true);
  b += chip(320, 44, 138, '윈도우 핵심 가동', true);
  b += chip(472, 44, 144, '바탕화면(셸) 출근', false);
  b += t(24, 96, '남은 용의자는 셸(탐색기) 하나 — 처방도 그 순서입니다', { size: 11.5, weight: 600, fill: COLOR.text });
  const rows = [
    ['① 몇 분 기다리기', '업데이트 뒤 첫 부팅·느린 디스크는 출근이 늦습니다'],
    ['② 탐색기 재출근', 'Ctrl+Shift+Esc → 새 작업 실행 → explorer 입력'],
    ['③ 매번 반복이면', '그래픽 드라이버·시작 프로그램 충돌 — 안전 모드 실험'],
  ];
  rows.forEach((r, i) => {
    b += t(36, 120 + i * 18, r[0], { size: 10.5, weight: 600, fill: COLOR.accent });
    b += t(190, 120 + i * 18, r[1], { size: 9.8, fill: COLOR.mute });
  });
  b += t(24, 184, '커서조차 없는 완전 검정은 이 글이 아니라 부팅 릴레이(신호 없음) 판정입니다', { size: 10, fill: COLOR.mute });
  return figure(
    '검은 화면 + 커서 — 커서가 증인',
    W, 196, b,
    '커서가 움직인다는 것만으로 신호·그래픽·윈도우 핵심은 무죄가 되고, 남은 용의자는 바탕화면을 그리는 셸 하나입니다.'
  );
}

function reuseMovingTiers() {
  const W = 640;
  const tier = (x, w, color, head, sub, headFill) => {
    let s = rect(x, 56, w, 26, color, { r: 8 });
    s += t(x + w / 2, 73, head, { anchor: 'middle', size: 10.5, weight: 600, fill: headFill || '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 100 + i * 16, ln, { size: 9.6, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '업그레이드 이사 — 짐마다 통과해야 할 관문이 다릅니다', { weight: 600, size: 13 });
  b += tier(24, 190, COLOR.fit, '그냥 가는 짐', ['모니터 · 키보드 · 마우스', '케이스(치수만) · 저장장치', '그래픽카드(커넥터 확인)']);
  b += tier(226, 190, COLOR.accent, '규격 관문', ['램: DDR 세대는 보드가 정함', '쿨러: 소켓 브래킷 (제품에 따라)', '케이스: 폼팩터 · GPU 길이']);
  b += tier(428, 188, COLOR.over, '나이 관문', ['파워: 용량+커넥터+연식 3중', '소모 부품(팬)은 연식이 판정', '→ 애매하면 새로 (보험 성격)']);
  b += t(24, 172, '공통 주의: OS 디스크 이사는 별도 판정 · 내보내는 저장장치는 개인정보 정리부터', { size: 10.5, fill: COLOR.mute });
  return figure(
    '부품 재사용 — 이사 관문 3종',
    W, 190, b,
    '모니터·케이스·저장장치는 대체로 그냥 이사 가고, 램·쿨러는 규격 관문을, 파워는 나이 관문까지 통과해야 합니다.'
  );
}

function iconsThreeForks() {
  const W = 640;
  const fork = (x, w, color, head, sub, headFill) => {
    let s = rect(x, 96, w, 24, color, { r: 7 });
    s += t(x + w / 2, 112, head, { anchor: 'middle', size: 10.5, weight: 600, fill: headFill || '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 138 + i * 15, ln, { size: 9.4, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '판정 1분: 탐색기의 "바탕 화면" 폴더부터', { weight: 600, size: 13 });
  b += rect(200, 40, 240, 24, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(320, 56, '폴더 안에 파일이 있는가?', { anchor: 'middle', size: 10.5, weight: 600, fill: COLOR.text });
  b += t(130, 82, '있다(실물 무사) ↙', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += t(320, 82, '↓ 비어 있다', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += t(508, 82, '↘ 작업표시줄도 없다', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += fork(24, 190, COLOR.fit, '① 표시 스위치', ['우클릭 → 보기 →', '"바탕 화면 아이콘 표시"', '체크 하나로 끝나는 갈래']);
  b += fork(226, 190, COLOR.accent, '② 위치·계정', ['바탕화면 폴더가 이사감', '(원드라이브·다른 계정)', '→ 실물 위치부터 추적']);
  b += fork(428, 188, COLOR.over, '③ 탐색기 층', ['그리는 담당자가 결근', '→ 작업 관리자에서', '   탐색기 다시 시작']);
  return figure(
    '아이콘 실종 — 폴더 판정과 세 갈래',
    W, 200, b,
    '바탕 화면 폴더에 파일이 있으면 표시 스위치, 비어 있으면 위치·계정, 작업표시줄까지 없으면 탐색기 층입니다.'
  );
}

function frontUsbPath() {
  const W = 640;
  let b = '';
  b += t(24, 26, '뒷면과 앞면은 길이 다릅니다 — 앞면에만 중간 고리 둘', { weight: 600, size: 13 });
  b += t(24, 52, '뒷면 포트', { size: 10.5, weight: 600, fill: COLOR.fit });
  b += rect(100, 40, 130, 24, COLOR.fit, { r: 7 });
  b += t(165, 56, '메인보드 직결', { anchor: 'middle', size: 10.5, weight: 600, fill: '#fff' });
  b += t(240, 56, '→ 탈 날 자리가 거의 없음', { size: 10, fill: COLOR.mute });
  b += t(24, 96, '앞면 포트', { size: 10.5, weight: 600, fill: COLOR.over });
  const chain = [['보드 헤더', COLOR.accent], ['내부 케이블', COLOR.over], ['케이스 앞면 기판', COLOR.over], ['포트', COLOR.accent]];
  let x = 100;
  chain.forEach(([label, color], i) => {
    const w = 118;
    b += rect(x, 84, w, 24, color, { r: 7 });
    b += t(x + w / 2, 100, label, { anchor: 'middle', size: 10, weight: 600, fill: '#fff' });
    if (i < chain.length - 1) b += t(x + w + 6, 100, '→', { size: 11, fill: COLOR.mute });
    x += w + 22;
  });
  const rows = [
    ['조립·청소·이사 뒤부터', '헤더에서 케이블이 빠졌거나 덜 꽂힘 — 단골'],
    ['특정 기기(외장하드)만', '전력 갈래 — 앞면 급전의 한계'],
    ['오래 쓴 케이스에서 서서히', '포트 자체의 노후(헐거움) 갈래'],
  ];
  rows.forEach((r, i) => {
    b += t(36, 138 + i * 18, r[0], { size: 10, weight: 600, fill: COLOR.accent });
    b += t(230, 138 + i * 18, r[1], { size: 9.8, fill: COLOR.mute });
  });
  b += t(24, 202, '격리 1분: 같은 기기를 뒷면에 — 되면 기기·윈도우 무죄, 범인은 앞면 길 위에', { size: 10.5, fill: COLOR.mute });
  return figure(
    '전면 USB — 길이 하나 더 있는 구조',
    W, 214, b,
    '앞면 포트는 보드 헤더와 내부 케이블을 거치는 별도의 길이라, 뒷면에서 되는 기기가 앞면에서만 안 되면 그 길 위의 고리가 용의자입니다.'
  );
}

function coilWhineSignature() {
  const W = 640;
  let b = '';
  b += t(24, 26, '소리의 지문 — 부하를 따라가는가', { weight: 600, size: 13 });
  b += t(24, 50, '부하(프레임)', { size: 9.5, fill: COLOR.mute });
  b += rect(110, 40, 200, 14, COLOR.soft, { r: 4, stroke: COLOR.line });
  b += rect(110, 40, 60, 14, COLOR.accent, { r: 4 });
  b += rect(230, 40, 80, 14, COLOR.accent, { r: 4 });
  b += t(330, 51, '← 메뉴·로딩 순간 치솟음', { size: 9.5, fill: COLOR.mute });
  b += t(24, 76, '코일노이즈', { size: 9.5, weight: 600, fill: COLOR.fit });
  b += rect(110, 66, 60, 14, COLOR.fit, { r: 4 });
  b += rect(230, 66, 80, 14, COLOR.fit, { r: 4 });
  b += t(330, 77, '부하와 같이 오르내리는 가는 소리 = 고장 아님', { size: 9.5, fill: COLOR.mute });
  b += t(24, 102, '고장 소리', { size: 9.5, weight: 600, fill: COLOR.over });
  b += rect(110, 92, 200, 14, COLOR.over, { r: 4 });
  b += t(330, 103, '부하 무관하게 계속 — 드르륵·딸깍은 팬·이물 점검 대상', { size: 9.5, fill: COLOR.mute });
  const rows = [
    ['가늘고 높은 소리, 장면 따라 톤 변화', '코일노이즈 — 성능·수명 무관'],
    ['드르륵·갈림·딸깍 (부하 무관)', '팬 베어링·케이블 간섭·이물 — 점검'],
    ['스피커·헤드폰의 지지직', '카드가 아니라 오디오 경로 갈래'],
  ];
  rows.forEach((r, i) => {
    b += t(36, 132 + i * 18, r[0], { size: 10, weight: 600, fill: COLOR.accent });
    b += t(290, 132 + i * 18, r[1], { size: 9.8, fill: COLOR.mute });
  });
  b += t(24, 196, '처방 1순위는 프레임 제한 — 부하의 출렁임을 줄이면 소리도 잦아드는 경우가 많습니다', { size: 10.5, fill: COLOR.mute });
  return figure(
    '코일노이즈 판별 — 소리의 지문',
    W, 208, b,
    '부하를 따라 오르내리는 가늘고 높은 소리는 코일노이즈(고장 아님)이고, 부하와 무관한 드르륵·딸깍은 점검 대상입니다.'
  );
}

function soundFingerprint() {
  const W = 640;
  const box = (x, w, color, head, sub, headFill) => {
    let s = rect(x, 96, w, 24, color, { r: 7 });
    s += t(x + w / 2, 112, head, { anchor: 'middle', size: 10.5, weight: 600, fill: headFill || '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 138 + i * 15, ln, { size: 9.4, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '첫 실험: 윈도우 볼륨을 음소거하고 기다린다', { weight: 600, size: 13 });
  b += rect(200, 40, 240, 24, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(320, 56, '음소거해도 소리가 나는가?', { anchor: 'middle', size: 10.5, weight: 600, fill: COLOR.text });
  b += t(150, 82, '안 남 = 윈도우 소리 ↙', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += t(500, 82, '↘ 그래도 남 = 윈도우 밖', { anchor: 'middle', size: 10, fill: COLOR.mute });
  b += box(24, 190, COLOR.fit, '뚜둥·뚱 (연결·해제음)', ['어떤 장치가 붙었다 떨어짐', '장치 관리자 열어두고 관찰', '→ USB 하나씩 빼기 격리']);
  b += box(226, 190, COLOR.accent, '띠링 (알림음)', ['볼륨 믹서 열어두고 소리', '순간 움직이는 게이지 = 범인', '→ 알림 센터 이력·사이트 알림']);
  b += box(428, 188, COLOR.over, '삐— (기기 경고음)', ['본체 비프 · UPS 배터리 ·', '모니터 등 기기 자체 소리', '→ 기기별 하나씩 끄기 격리']);
  return figure(
    '유령 소리 수사 — 음소거 실험과 소리 3종',
    W, 200, b,
    '음소거로 윈도우 안팎을 가른 뒤, 연결음이면 장치 격리, 알림음이면 볼륨 믹서 관찰, 경고음이면 기기별 격리입니다.'
  );
}

function focusThief() {
  const W = 640;
  let b = '';
  b += t(24, 26, '게임이 저절로 내려감 = 누가 앞자리(포커스)를 훔친 것', { weight: 600, size: 12.5 });
  b += rect(24, 42, 170, 28, COLOR.fit, { r: 8 });
  b += t(109, 60, '전체화면 게임', { anchor: 'middle', size: 11, weight: 600, fill: '#fff' });
  b += t(210, 60, '← 자리를 뺏기면 비켜서는 게 표준 동작 (크래시 아님)', { size: 10, fill: COLOR.mute });
  b += t(24, 100, '용의자 수배 전단', { size: 11.5, weight: 600, fill: COLOR.text });
  const rows = [
    ['튕긴 직후 새 창·알림이 보임', '그놈이 범인 — 그 앱의 알림·팝업을 잠재우기'],
    ['특정 시간대·주기적', '예약된 백그라운드 작업(업데이트·검사) 정황'],
    ['단서가 안 보임', '방해 금지(집중 지원) 켜고 게임 — 초인종 일괄 차단'],
  ];
  rows.forEach((r, i) => {
    b += t(36, 124 + i * 18, r[0], { size: 10, weight: 600, fill: COLOR.accent });
    b += t(250, 124 + i * 18, r[1], { size: 9.8, fill: COLOR.mute });
  });
  b += t(24, 188, '우회로: 테두리 없는 창 모드 — 자리를 뺏겨도 화면이 무너지지 않는 구조', { size: 10.5, fill: COLOR.mute });
  return figure(
    '포커스 도둑 수사 — 저절로 내려가는 게임',
    W, 200, b,
    '게임이 살아 있는 채 내려갔다면 크래시가 아니라 포커스를 뺏긴 것 — 직후 화면의 단서, 주기성, 방해 금지 순서로 범인을 좁힙니다.'
  );
}

function coldBootLadder() {
  const W = 640;
  const box = (x, w, color, head, sub, headFill) => {
    let s = rect(x, 56, w, 26, color, { r: 8 });
    s += t(x + w / 2, 73, head, { anchor: 'middle', size: 10.5, weight: 600, fill: headFill || '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 100 + i * 16, ln, { size: 9.5, fill: COLOR.mute });
    });
    return s;
  };
  let b = '';
  b += t(24, 26, '추위 정황 판정 — 언제 되고 언제 안 되나', { weight: 600, size: 13 });
  b += box(24, 190, COLOR.fit, '저온 정황 (추위 탓)', ['추운 아침·첫 부팅만 실패', '방이 데워지면 멀쩡히 켜짐', '→ 실온 회복 후 재시도가 처방']);
  b += box(226, 190, COLOR.over, '결로 경보 (진짜 위험)', ['찬 기기를 따뜻한 방에 들임', '(겨울 택배·이동 직후)', '→ 몇 시간 실온 적응 후 전원']);
  b += box(428, 188, COLOR.accent, '노화 신호 (반복되면)', ['추위가 드러낸 약한 고리', '파워 출력·CMOS 배터리 갈래', '→ 해마다 심해지면 점검']);
  b += t(24, 172, '비권장: 히터·드라이어 급가열 — 온도 차는 결로의 재료입니다. 자연스러운 실온 회복이 안전한 길', { size: 10, fill: COLOR.mute });
  return figure(
    '추위 타는 컴퓨터 — 세 갈래',
    W, 190, b,
    '방이 데워지면 켜지는 패턴은 저온 정황, 찬 기기를 들인 직후는 결로 경보, 해마다 반복·심화되면 노화 신호입니다.'
  );
}

function gamepadTwoLanguages() {
  const W = 640;
  const pill = (x, y, w, label, color) => {
    let s = rect(x, y, w, 26, color, { r: 8 });
    s += t(x + w / 2, y + 17, label, { anchor: 'middle', size: 10.5, weight: 600, fill: '#fff' });
    return s;
  };
  let b = '';
  b += t(24, 26, '연결은 멀쩡한데 대화가 안 된다 — 입력 규격이 둘이라서', { weight: 600, size: 13 });
  b += t(24, 56, '패드', { size: 10.5, weight: 600, fill: COLOR.text });
  b += pill(80, 40, 150, '최신 표준 (XInput)', COLOR.fit);
  b += pill(80, 72, 150, '옛 방식 (DirectInput)', COLOR.over);
  b += t(410, 56, '게임', { size: 10.5, weight: 600, fill: COLOR.text });
  b += pill(460, 40, 156, '최신 표준만 앎', COLOR.fit);
  b += pill(460, 72, 156, '옛 방식만 앎', COLOR.over);
  b += t(345, 58, '↔ 같은 말 = 됨', { anchor: 'middle', size: 10, fill: COLOR.fit, weight: 600 });
  b += t(345, 90, '↔ 다른 말 = 무반응', { anchor: 'middle', size: 10, fill: COLOR.over, weight: 600 });
  b += t(24, 128, '판정 순서', { size: 11.5, weight: 600, fill: COLOR.text });
  const rows = [
    ['① 윈도우 컨트롤러 설정에서 입력이 보이나', '안 보이면 연결 층(케이블·포트·유선 격리)부터'],
    ['② 보이는데 게임만 무반응', '규격 불일치 — 스팀이면 통역 기능을 켜고/끄고 양방향 실험'],
    ['③ 다른 입력 장치가 꽂혀 있나', '게임이 엉뚱한 장치를 1번으로 잡는 함정 — 문제 패드만 남기기'],
  ];
  rows.forEach((r, i) => {
    b += t(36, 150 + i * 18, r[0], { size: 10, weight: 600, fill: COLOR.accent });
    b += t(292, 150 + i * 18, r[1], { size: 9.6, fill: COLOR.mute });
  });
  return figure(
    '패드 인식 — 두 개의 언어',
    W, 212, b,
    '윈도우가 패드를 보는데 게임만 무반응이면 대부분 패드와 게임이 서로 다른 입력 규격을 쓰는 경우라, 통역(변환) 쪽에서 풀어야 합니다.'
  );
}

function ledBlinkRhythm() {
  const W = 640;
  const col = (x, w, color, head, sub) => {
    let s = rect(x, 72, w, 26, color, { r: 8 });
    s += t(x + w / 2, 89, head, { anchor: 'middle', size: 10.5, weight: 600, fill: '#fff' });
    sub.forEach((ln, i) => {
      s += t(x + 6, 116 + i * 16, ln, { size: 9.5, fill: COLOR.mute });
    });
    return s;
  };
  const wave = (x, y, pts, color) => {
    let s = '';
    pts.forEach(([dx, h]) => { s += rect(x + dx, y + 14 - h, 8, h, color, { r: 2 }); });
    return s;
  };
  let b = '';
  b += t(24, 26, '깜빡임의 리듬과 위치가 뜻을 정합니다', { weight: 600, size: 13 });
  b += wave(60, 36, [[0, 4], [12, 8], [24, 12], [36, 8], [48, 4], [60, 8], [72, 12], [84, 8]], COLOR.fit);
  b += wave(262, 36, [[0, 12], [18, 12], [36, 12], [54, 12], [72, 12], [90, 12]], COLOR.over);
  b += wave(466, 36, [[0, 12], [30, 12], [60, 12], [90, 12]], COLOR.accent);
  b += col(24, 190, COLOR.fit, '천천히 숨쉬듯 (본체)', ['절전(대기) 상태 표시 — 정상', '키보드·마우스·전원 버튼으로', '깨우면 끝 (보드에 따라 다름)']);
  b += col(226, 190, COLOR.over, '켜려다 꺼짐 반복 (본체)', ['팬이 멈칫하고 LED만 깜빡', '전원 공급 시도가 실패하는 중', '→ 방전 리셋 · 파워 · 접촉']);
  b += col(428, 188, COLOR.accent, '모니터 램프만 깜빡', ['본체가 아니라 모니터 쪽 표시', '"신호를 기다리는 중"', '→ 케이블 · 입력 소스 · 부팅']);
  b += t(24, 190, '먼저 확인: 깜빡이는 게 본체 불인가, 모니터 불인가 — 여기서 갈래가 반으로 줄어듭니다', { size: 10.5, fill: COLOR.mute });
  return figure(
    '전원 LED 깜빡임 — 리듬 판정',
    W, 202, b,
    '본체 LED가 숨쉬듯 천천히 깜빡이면 절전 표시, 켜지려다 꺼지기를 반복하며 깜빡이면 전원 공급 실패, 모니터 램프만 깜빡이면 신호 대기입니다.'
  );
}

function hdrGuestStage() {
  const W = 640;
  let b = '';
  b += t(24, 26, 'HDR을 켜면 무대가 바뀌고, 일반 화면은 "손님"이 됩니다', { weight: 600, size: 13 });
  b += rect(24, 44, 592, 34, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(40, 66, 'HDR 무대', { size: 11, weight: 600, fill: COLOR.text });
  b += rect(130, 50, 150, 22, COLOR.fit, { r: 6 });
  b += t(205, 65, 'HDR 영상·게임 (원주민)', { anchor: 'middle', size: 9.8, weight: 600, fill: '#fff' });
  b += rect(300, 50, 300, 22, COLOR.over, { r: 6 });
  b += t(450, 65, '바탕화면·브라우저·문서 (SDR 손님 — 변환을 거쳐 얹힘)', { anchor: 'middle', size: 9.6, weight: 600, fill: '#fff' });
  b += t(24, 104, '변환 기준값이 모니터와 안 맞으면 → 손님들이 전부 창백(물 빠짐)', { size: 10.5, fill: COLOR.mute });
  const rows = [
    ['① SDR 콘텐츠 밝기 슬라이더', '물 빠져 보이지 않는 지점까지 올리기 — 정공법'],
    ['② 켤 가치 판정', '모니터가 HDR 무대급(밝기·명암 여유)인지부터'],
    ['③ 상시가 아니라 스위치', 'HDR 콘텐츠 볼 때만 켜는 운용이 현실적 절충'],
  ];
  rows.forEach((r, i) => {
    b += t(36, 132 + i * 18, r[0], { size: 10, weight: 600, fill: COLOR.accent });
    b += t(250, 132 + i * 18, r[1], { size: 9.8, fill: COLOR.mute });
  });
  return figure(
    'HDR 물빠짐 — 무대와 손님',
    W, 196, b,
    'HDR을 켜면 일반(SDR) 화면은 변환을 거쳐 얹히는 손님이 되고, 그 기준값이 안 맞으면 물 빠져 보입니다 — 슬라이더로 기준값부터 맞춥니다.'
  );
}

function appAudioLedger() {
  const W = 640;
  const row = (y, app, vol, dev, ok) => {
    let s = rect(24, y, 150, 24, COLOR.soft, { r: 6, stroke: COLOR.line });
    s += t(99, y + 16, app, { anchor: 'middle', size: 10, weight: 600, fill: COLOR.text });
    s += t(186, y + 16, '→', { size: 11, fill: COLOR.mute });
    s += rect(204, y, 130, 24, ok ? COLOR.fit : COLOR.over, { r: 6 });
    s += t(269, y + 16, vol, { anchor: 'middle', size: 10, weight: 600, fill: '#fff' });
    s += t(346, y + 16, '→', { size: 11, fill: COLOR.mute });
    s += rect(364, y, 252, 24, ok ? COLOR.fit : COLOR.over, { r: 6 });
    s += t(490, y + 16, dev, { anchor: 'middle', size: 10, weight: 600, fill: '#fff' });
    return s;
  };
  let b = '';
  b += t(24, 26, '윈도우는 앱마다 따로 장부를 씁니다 — 볼륨 한 칸, 나갈 문 한 칸', { weight: 600, size: 12.5 });
  b += t(99, 50, '앱', { anchor: 'middle', size: 9.8, fill: COLOR.mute });
  b += t(269, 50, '앱별 볼륨(믹서)', { anchor: 'middle', size: 9.8, fill: COLOR.mute });
  b += t(490, 50, '앱별 출력 장치', { anchor: 'middle', size: 9.8, fill: COLOR.mute });
  b += row(58, '브라우저', '80', '기본 장치 (스피커) — 들림', true);
  b += row(88, '음악 앱', '60', '기본 장치 (스피커) — 들림', true);
  b += row(118, '게임', '0 또는 음소거?', '뽑아 둔 헤드셋? — 조용', false);
  b += t(24, 166, '한 앱만 조용하면 고장이 아니라 그 앱의 장부 한 줄 — 볼륨 믹서 → 앱별 출력 장치 → 게임 내 설정 순서로 엽니다', { size: 10, fill: COLOR.mute });
  return figure(
    '특정 앱만 무음 — 앱별 장부',
    W, 178, b,
    '윈도우는 앱마다 볼륨과 출력 장치를 따로 기억하므로, 한 앱만 조용하면 그 앱의 장부(음소거·0 볼륨·다른 출력 장치)부터 확인합니다.'
  );
}

function debugLedRelay() {
  const W = 640;
  const names = ['CPU', 'DRAM', 'VGA', 'BOOT'];
  const sub = ['보조 전원선·장착·바이오스', '재장착·한 장씩·CMOS', '보조 전원·장착·격리', '부팅 장치·순서·윈도우'];
  let b = '';
  b += t(24, 26, '부팅 점검은 릴레이 — 불이 잠깐 켜졌다 꺼지면 통과, 켜진 채 남으면 그 단계에서 멈춘 것', { weight: 600, size: 12.5 });
  names.forEach((n, i) => {
    const x = 24 + i * 152;
    const stuck = i === 1;
    b += rect(x, 44, 136, 54, stuck ? COLOR.over : COLOR.soft, { r: 8, stroke: stuck ? COLOR.over : COLOR.line });
    b += t(x + 68, 66, n, { anchor: 'middle', size: 13, weight: 700, fill: stuck ? '#fff' : COLOR.text });
    b += t(x + 68, 86, stuck ? '켜진 채 남음 — 여기서 멈춤' : (i < 1 ? '켜졌다 꺼짐 — 통과' : '아직 차례 아님'), { anchor: 'middle', size: 9.6, fill: stuck ? '#fff' : COLOR.mute });
    if (i < 3) b += t(x + 144, 76, '→', { anchor: 'middle', size: 13, fill: COLOR.mute });
    b += t(x + 68, 118, sub[i], { anchor: 'middle', size: 9.6, fill: COLOR.mute });
  });
  b += t(24, 150, '읽는 법은 하나 — 몇 초 뒤에도 꺼지지 않는 불이 멈춘 단계. 앞 단계는 이미 통과했다는 뜻이 같이 들어 있습니다', { size: 10, fill: COLOR.mute });
  return figure(
    '메인보드 표시등 — 남아 있는 불이 멈춘 단계',
    W, 162, b,
    '메인보드의 네 표시등(CPU·DRAM·VGA·BOOT)은 점검 순서대로 잠깐씩 켜졌다 꺼지고, 막힌 단계의 불만 켜진 채 남습니다. 남은 불이 곧 갈래 판정입니다.'
  );
}

function blackoutTwoLanes() {
  const W = 640;
  const lane = (y, fill, led, scene, verdict, chain) => {
    let s = rect(24, y, 120, 58, fill, { r: 8 });
    s += t(84, y + 25, led, { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
    s += t(84, y + 43, scene, { anchor: 'middle', size: 9.4, fill: '#fff' });
    s += t(158, y + 33, '→', { size: 13, fill: COLOR.mute });
    s += rect(176, y, 128, 58, COLOR.soft, { r: 8, stroke: COLOR.line });
    s += t(240, y + 34, verdict, { anchor: 'middle', size: 11, weight: 700, fill: COLOR.text });
    s += t(318, y + 33, '→', { size: 13, fill: COLOR.mute });
    s += rect(336, y, 280, 58, COLOR.soft, { r: 8, stroke: COLOR.line });
    s += t(476, y + 34, chain, { anchor: 'middle', size: 9.8, fill: COLOR.text });
    return s;
  };
  let b = '';
  b += t(24, 26, '꺼지는 1초 동안 — 모니터 전원 표시등이 어땠나', { weight: 600, size: 12.5 });
  b += t(84, 46, '표시등 · 복귀 장면', { anchor: 'middle', size: 9.6, fill: COLOR.mute });
  b += t(240, 46, '판정', { anchor: 'middle', size: 9.6, fill: COLOR.mute });
  b += t(476, 46, '용의자 순서', { anchor: 'middle', size: 9.6, fill: COLOR.mute });
  b += lane(54, COLOR.over, '표시등 꺼짐', '로고·시작 화면 다시 뜸', '전원 갈래', '전원선·어댑터 → 콘센트·멀티탭 → 모니터 자체');
  b += lane(122, COLOR.fit, '표시등 그대로', '"신호 없음" 스침 → 복귀', '신호 갈래', '케이블(접촉·체급) → 포트 → 드라이버 → 중간 장치');
  b += t(24, 204, 'HDR 켜고 끌 때·게임 시작 순간에만 1~2초 꺼지는 건 모드 전환 — 정상이라 사다리를 탈 필요가 없습니다', { size: 10, fill: COLOR.mute });
  return figure(
    '모니터 1초 꺼짐 — 전원 갈래와 신호 갈래',
    W, 216, b,
    '모니터가 잠깐 꺼졌다 켜질 때 전원 표시등이 같이 꺼졌으면 전원 갈래, 켜진 채였으면 신호 갈래입니다. 용의자 순서가 갈래마다 다릅니다.'
  );
}

function bandwidthLanes() {
  const W = 640;
  const x0 = 150, full = 456, max = 42.6;
  const bar = (y, label, val, fill, note) => {
    const w = Math.max(6, Math.round(full * val / max));
    let s = t(x0 - 10, y + 15, label, { anchor: 'end', size: 10, weight: 600, fill: COLOR.text });
    s += rect(x0, y, w, 20, fill, { r: 4 });
    s += t(x0 + w + 8, y + 15, note, { size: 9.6, fill: COLOR.mute });
    return s;
  };
  let b = '';
  b += t(24, 24, '필요한 양(화면) vs 실어 나를 수 있는 양(단자 실효값) — 단위 Gbps', { weight: 600, size: 12.5 });
  b += t(24, 46, '화면이 요구하는 양', { size: 9.6, fill: COLOR.mute });
  b += bar(52, 'FHD 60Hz', 3.2, COLOR.fit, '3.2');
  b += bar(78, 'QHD 60Hz', 5.6, COLOR.fit, '5.6');
  b += bar(104, '4K 60Hz', 12.5, COLOR.accent, '12.5 — HDMI 2.0 안에 겨우');
  b += bar(130, '4K 120Hz', 25.1, COLOR.over, '25.1 — DP 1.4도 빠듯');
  b += t(24, 172, '단자가 실어 나를 수 있는 양', { size: 9.6, fill: COLOR.mute });
  b += bar(178, 'HDMI 2.0', 14.4, COLOR.soft, '14.4');
  b += bar(204, 'DP 1.4', 25.92, COLOR.soft, '25.9');
  b += bar(230, 'HDMI 2.1', 42.6, COLOR.soft, '42.6');
  b += t(24, 272, '막대가 단자 막대보다 길면 그 조합은 못 나갑니다 — QHD까지는 어디든 여유, 4K부터 단자를 봅니다', { size: 10, fill: COLOR.mute });
  return figure(
    'DP vs HDMI — 필요한 양과 실어 나르는 양',
    W, 284, b,
    '화면이 요구하는 대역폭(해상도×주사율)과 단자 실효 대역폭을 같은 자로 나란히 둔 그림. 4K 60Hz가 HDMI 2.0 안에 겨우 들어가고, 4K 120Hz는 DP 1.4도 빠듯합니다.'
  );
}

function clickDeadFork() {
  const W = 640;
  const box = (x, y, w, h, fill, l1, l2, dark) => {
    let s = rect(x, y, w, h, fill, { r: 8, stroke: dark ? fill : COLOR.line });
    s += t(x + w / 2, y + (l2 ? 20 : h / 2 + 4), l1, { anchor: 'middle', size: 10.5, weight: 700, fill: dark ? '#fff' : COLOR.text });
    if (l2) s += t(x + w / 2, y + 37, l2, { anchor: 'middle', size: 9.4, fill: dark ? '#fff' : COLOR.mute });
    return s;
  };
  let b = '';
  b += t(24, 24, '커서는 움직인다 = 전체 고장이 아니다 — 키보드 두 번으로 막힌 층을 가릅니다', { weight: 600, size: 12.5 });
  b += box(24, 40, 200, 46, COLOR.soft, 'Ctrl + Alt + Del', '파란 화면이 뜨나?', false);
  b += t(236, 60, '안 뜸 →', { size: 9.6, fill: COLOR.mute });
  b += box(290, 40, 326, 46, COLOR.over, '④ 반쯤 얼어붙은 중', '느려지다 멈춤 — 반복이면 저장장치·램 사다리', true);
  b += t(124, 106, '뜸 ↓', { anchor: 'middle', size: 9.6, fill: COLOR.mute });
  b += box(24, 116, 200, 46, COLOR.soft, 'Ctrl + Shift + Esc', '작업 관리자 안에서 클릭이 되나?', false);
  b += t(236, 128, '된다 →', { size: 9.6, fill: COLOR.mute });
  b += box(290, 108, 326, 30, COLOR.fit, '① 앱이 입력을 삼킴 — Alt+Tab·응답 없음 끝내기', null, true);
  b += t(236, 160, '안 된다 →', { size: 9.6, fill: COLOR.mute });
  b += box(290, 144, 326, 30, COLOR.accent, '② 마우스 클릭 신호 — 포트·다른 마우스·무선', null, true);
  b += t(236, 196, '작업표시줄만 →', { size: 9.6, fill: COLOR.mute });
  b += box(290, 180, 326, 30, COLOR.fit, '③ 탐색기 멈춤 — 탐색기 다시 시작', null, true);
  b += t(24, 232, '마우스를 거치지 않고 시스템에 직접 말을 거는 두 단축키라, 마우스가 범인인지 아닌지가 여기서 갈립니다', { size: 10, fill: COLOR.mute });
  return figure(
    '클릭만 죽었을 때 — 막힌 층 가르기',
    W, 244, b,
    '커서가 살아 있으면 전체 멈춤이 아닙니다. Ctrl+Alt+Del과 작업 관리자 두 단축키의 반응으로 앱·마우스·탐색기·반쯤 멈춤 중 어느 층이 막혔는지 갈립니다.'
  );
}

function zeroFanThreshold() {
  const W = 640;
  let b = '';
  b += t(24, 24, '제로팬 — 부하가 임계를 넘을 때만 팬이 돕니다 (임계값은 제품에 따라 다름)', { weight: 600, size: 12.5 });
  b += t(24, 48, '부하 · 온도 →', { size: 9.6, fill: COLOR.mute });
  b += rect(24, 56, 300, 34, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(174, 71, '저부하 — 웹서핑·문서·대기', { anchor: 'middle', size: 10.5, weight: 700, fill: COLOR.text });
  b += t(174, 85, '팬 정지 = 정상 (방열판만으로 처리)', { anchor: 'middle', size: 9.4, fill: COLOR.mute });
  b += rect(326, 50, 3, 46, COLOR.accent);
  b += t(327, 112, '임계', { anchor: 'middle', size: 9.6, weight: 600, fill: COLOR.accent });
  b += rect(332, 56, 284, 34, COLOR.fit, { r: 6 });
  b += t(474, 71, '고부하 — 게임·렌더링', { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
  b += t(474, 85, '팬 회전 = 정상', { anchor: 'middle', size: 9.4, fill: '#fff' });
  b += rect(332, 128, 284, 34, COLOR.over, { r: 6 });
  b += t(474, 143, '고부하인데도 정지', { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
  b += t(474, 157, '문제 신호 — 확인 절차로', { anchor: 'middle', size: 9.4, fill: '#fff' });
  b += t(24, 143, '판정은 한 가지 — 고부하를 걸었을 때', { size: 10, weight: 600, fill: COLOR.text });
  b += t(24, 159, '도는지 안 도는지. 파워도 그래픽카드도 같은 논리입니다', { size: 10, fill: COLOR.mute });
  return figure(
    '제로팬 — 임계 아래 정지, 위에서 회전',
    W, 176, b,
    '제로팬 설계는 저부하·저온에서 팬을 일부러 멈추고 임계를 넘을 때만 돌립니다. 저부하 정지는 정상, 고부하에서도 정지면 문제 신호입니다.'
  );
}

function busyCursorLoop() {
  const W = 640;
  const step = (x, y, w, fill, l1, l2, dark) => {
    let s = rect(x, y, w, 46, fill, { r: 8, stroke: dark ? fill : COLOR.line });
    s += t(x + w / 2, y + 19, l1, { anchor: 'middle', size: 10.5, weight: 700, fill: dark ? '#fff' : COLOR.text });
    s += t(x + w / 2, y + 36, l2, { anchor: 'middle', size: 9.2, fill: dark ? '#fff' : COLOR.mute });
    return s;
  };
  let b = '';
  b += t(24, 24, '로딩 원 = "무언가 시작되는 중" — 규칙적으로 깜빡이면 뒤에서 같은 시작이 되풀이되는 것', { weight: 600, size: 12.5 });
  const xs = [24, 176, 328, 480];
  const lab = ['시작', '원 켜짐', '끝남', '원 꺼짐'];
  xs.forEach((x, i) => {
    b += rect(x, 46, 126, 28, i % 2 === 0 ? COLOR.soft : COLOR.accent, { r: 6, stroke: i % 2 === 0 ? COLOR.line : COLOR.accent });
    b += t(x + 63, 64, lab[i], { anchor: 'middle', size: 10, weight: 600, fill: i % 2 === 0 ? COLOR.text : '#fff' });
    if (i < 3) b += t(x + 139, 64, '→', { anchor: 'middle', size: 12, fill: COLOR.mute });
  });
  b += t(606, 64, '↺ 1~2초', { anchor: 'end', size: 9.4, fill: COLOR.over, weight: 600 });
  b += t(24, 96, '수사 순서 — 되풀이하는 놈을 찾습니다', { size: 10, weight: 600, fill: COLOR.text });
  b += step(24, 106, 186, COLOR.fit, '① 작업 관리자', '박자 맞춰 들썩이는 앱', true);
  b += t(222, 133, '→', { anchor: 'middle', size: 12, fill: COLOR.mute });
  b += step(234, 106, 186, COLOR.fit, '② 장치 관리자', '스스로 새로고침 = 장치 반복 연결', true);
  b += t(432, 133, '→', { anchor: 'middle', size: 12, fill: COLOR.mute });
  b += step(444, 106, 172, COLOR.soft, '③ 클린 부팅', '시작 프로그램 통째 격리', false);
  b += t(24, 172, '불규칙하게, 뭔가 할 때만 뜨는 원은 실제 작업의 바쁨 표시라 대개 정상입니다', { size: 10, fill: COLOR.mute });
  return figure(
    '로딩 원 깜빡임 — 반복 시작의 흔적',
    W, 184, b,
    '커서 옆 로딩 원은 앱이 시작될 때 뜨는 표시라, 규칙적으로 깜빡이면 어떤 작업이 짧은 주기로 반복 시작되는 것입니다. 작업 관리자·장치 관리자·클린 부팅 순서로 범인을 좁힙니다.'
  );
}

function migrateVsClean() {
  const W = 640;
  const box = (x, y, w, h, fill, lines, dark) => {
    let s = rect(x, y, w, h, fill, { r: 8, stroke: dark ? fill : COLOR.line });
    lines.forEach((l, i) => {
      s += t(x + w / 2, y + 19 + i * 15, l, { anchor: 'middle', size: i === 0 ? 10.5 : 9.4, weight: i === 0 ? 700 : 400, fill: dark ? '#fff' : (i === 0 ? COLOR.text : COLOR.mute) });
    });
    return s;
  };
  let b = '';
  b += t(24, 24, '복사는 다 같이 갑니다 — 옮길 가치가 있는 상태인지가 갈림길', { weight: 600, size: 12.5 });
  b += box(24, 40, 170, 78, COLOR.soft, ['옛 SSD', '윈도우 · 프로그램 · 설정', '+ 쌓인 찌꺼기 · 숨은 문제'], false);
  b += t(212, 66, '마이그레이션 →', { size: 9.6, weight: 600, fill: COLOR.fit });
  b += t(212, 104, '클린설치 →', { size: 9.6, weight: 600, fill: COLOR.accent });
  b += box(316, 40, 300, 34, COLOR.fit, ['새 SSD = 옛 집 그대로 (문제도 같이 이사)'], true);
  b += box(316, 84, 300, 34, COLOR.accent, ['새 SSD = 빈 윈도우 + 백업에서 자료만'], true);
  b += t(24, 146, '멀쩡하고 새것에 가까우면 위, 느려졌거나 문제가 있던 시스템이면 아래 — 어느 쪽이든 백업 먼저, 원본은 성공 확인 전까지 보존', { size: 10, fill: COLOR.mute });
  return figure(
    '마이그레이션 vs 클린설치 — 무엇이 따라가나',
    W, 158, b,
    '마이그레이션은 옛 시스템을 문제까지 통째로 새 SSD에 복사하고, 클린설치는 빈 윈도우에 백업한 자료만 옮깁니다. 옮길 가치가 있는 상태인지가 선택 기준입니다.'
  );
}

function fanReportFork() {
  const W = 640;
  const box = (x, y, w, h, fill, l1, l2, dark) => {
    let s = rect(x, y, w, h, fill, { r: 8, stroke: dark ? fill : COLOR.line });
    s += t(x + w / 2, y + (l2 ? 20 : h / 2 + 4), l1, { anchor: 'middle', size: 10.5, weight: 700, fill: dark ? '#fff' : COLOR.text });
    if (l2) s += t(x + w / 2, y + 37, l2, { anchor: 'middle', size: 9.4, fill: dark ? '#fff' : COLOR.mute });
    return s;
  };
  let b = '';
  b += t(24, 24, '메시지 = "CPU 팬 자리에서 회전 보고를 못 받았다" — 팬이 도는지 눈으로 보면 갈래가 갈립니다', { weight: 600, size: 12.5 });
  b += box(24, 42, 180, 46, COLOR.soft, '케이스 열고 전원', 'CPU 쿨러 팬이 도나?', false);
  b += t(216, 58, '안 돈다 →', { size: 9.6, fill: COLOR.mute });
  b += box(290, 42, 326, 46, COLOR.over, '① 보드 말이 맞음', '커넥터 재장착 → 팬 수명(교체) — 감시 끄지 말 것', true);
  b += t(216, 112, '잘 돈다 →', { size: 9.6, fill: COLOR.mute });
  b += box(290, 96, 326, 34, COLOR.fit, '② 다른 자리에 꽂힘 — CPU 팬 표기 자리로 (수랭은 펌프 자리 확인)', null, true);
  b += box(290, 138, 326, 34, COLOR.accent, '③ 너무 느려 못 들음 — 바이오스 하한값·팬 곡선 조정', null, true);
  b += t(24, 196, '감시 끄기는 팬 없는 구성(패시브·펌프 별도 감시)에서만 — 공랭에서 끄면 진짜 정지를 못 잡습니다', { size: 10, fill: COLOR.mute });
  return figure(
    'CPU Fan Error — 회전 보고가 끊긴 세 갈래',
    W, 208, b,
    'CPU Fan Error는 팬 고장 판정이 아니라 보드가 CPU 팬 자리에서 회전 신호를 못 읽었다는 보고입니다. 팬이 실제로 도는지 보면 연결·수명 / 자리 착오 / 저속 세 갈래로 갈립니다.'
  );
}

function bootFanRollcall() {
  const W = 640;
  let b = '';
  b += t(24, 24, '켤 때의 "위잉" — 제어가 잡히기 전 몇 초의 전속 점호', { weight: 600, size: 12.5 });
  b += t(24, 46, '시간 →', { size: 9.6, fill: COLOR.mute });
  b += rect(24, 54, 150, 34, COLOR.over, { r: 6 });
  b += t(99, 69, '0~몇 초 · 전속', { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
  b += t(99, 83, '보드가 아직 제어 전 — 큰 소리', { anchor: 'middle', size: 9.2, fill: '#fff' });
  b += t(186, 74, '→', { size: 13, fill: COLOR.mute });
  b += rect(204, 54, 150, 34, COLOR.accent, { r: 6 });
  b += t(279, 69, '제어 잡힘', { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
  b += t(279, 83, '온도 읽고 회전수 내림', { anchor: 'middle', size: 9.2, fill: '#fff' });
  b += t(366, 74, '→', { size: 13, fill: COLOR.mute });
  b += rect(384, 54, 232, 34, COLOR.fit, { r: 6 });
  b += t(500, 69, '조용 = 정상', { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
  b += t(500, 83, '점호가 끝난 평소 회전수', { anchor: 'middle', size: 9.2, fill: '#fff' });
  b += t(24, 118, '판정 대상은 점호 뒤에 남는 것', { size: 10, weight: 600, fill: COLOR.text });
  b += rect(24, 128, 290, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(169, 147, '① 조용해지지 않고 계속 크다 — 온도·먼지·제어 설정', { anchor: 'middle', size: 9.6, fill: COLOR.text });
  b += rect(326, 128, 290, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(471, 147, '② 소리의 결이 다르다 — 베어링·간섭·진동', { anchor: 'middle', size: 9.6, fill: COLOR.text });
  b += t(24, 180, '몇 초 뒤 조용해지는 위잉은 고장이 아니라 점호 — 켤 때 CPU Fan Error가 뜨는 건 점호가 아니라 회전 보고 부재의 별개 사건', { size: 10, fill: COLOR.mute });
  return figure(
    '켤 때 팬소리 — 점호 타임라인',
    W, 192, b,
    '전원 직후 몇 초는 보드가 팬을 제어하기 전이라 전속으로 돌며 큰 소리가 나고, 제어가 잡히면 조용해집니다. 판정 대상은 점호 뒤에도 남는 소음과 결이 다른 소리입니다.'
  );
}

function wakeSignalSources() {
  const W = 640;
  const src = (x, y, fill, l1, l2) => {
    let s = rect(x, y, 140, 50, fill, { r: 8 });
    s += t(x + 70, y + 20, l1, { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
    s += t(x + 70, y + 38, l2, { anchor: 'middle', size: 9.2, fill: '#fff' });
    return s;
  };
  let b = '';
  b += t(24, 24, '유령이 아니라 신호 — 잠든 컴퓨터를 깨우는 출처는 네 갈래로 정해져 있습니다', { weight: 600, size: 12.5 });
  b += src(24, 44, COLOR.fit, '① 입력 장치', '마우스·키보드 깨우기 허용');
  b += src(178, 44, COLOR.fit, '② 네트워크', 'WOL · 매직 패킷');
  b += src(332, 44, COLOR.accent, '③ 예약', '유지 관리·업데이트 작업');
  b += src(486, 44, COLOR.over, '④ 빠른 시작·바이오스', '종료였는데도 켜짐');
  [94, 248, 402, 556].forEach(x => { b += t(x, 112, '↓', { anchor: 'middle', size: 13, fill: COLOR.mute }); });
  b += rect(24, 122, 592, 34, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(320, 143, '잠든 컴퓨터 — 깨운 출처는 장부(이벤트 기록·전원 명령)에 남습니다', { anchor: 'middle', size: 10.5, weight: 700, fill: COLOR.text });
  b += t(24, 180, '끄는 자리도 출처별로 다릅니다 — ① 장치 관리자 전원 관리 ② 네트워크 어댑터 WOL ③ 작업 스케줄러·전원 옵션 깨우기 타이머 ④ 빠른 시작 끄기·바이오스 전원 항목', { size: 9.8, fill: COLOR.mute });
  return figure(
    '혼자 켜지는 컴퓨터 — 깨우는 신호의 출처',
    W, 192, b,
    '컴퓨터를 깨우는 신호는 입력 장치·네트워크·예약 작업·빠른 시작(바이오스) 네 갈래로 정해져 있고, 누가 깨웠는지는 장부에 남습니다. 출처별로 끄는 자리가 다릅니다.'
  );
}

function popMomentMap() {
  const W = 640;
  const row = (y, fill, when, verdict, act, dark) => {
    let s = rect(24, y, 176, 30, fill, { r: 6, stroke: dark ? fill : COLOR.line });
    s += t(112, y + 19, when, { anchor: 'middle', size: 10, weight: 700, fill: dark ? '#fff' : COLOR.text });
    s += t(212, y + 19, '→', { size: 12, fill: COLOR.mute });
    s += t(230, y + 19, verdict, { size: 10, weight: 600, fill: COLOR.text });
    s += t(400, y + 19, act, { size: 9.6, fill: COLOR.mute });
    return s;
  };
  let b = '';
  b += t(24, 24, '퍽 = 전기가 들어오고 나가는 순간이 소리로 새는 것 — 판정은 "언제 나는가"', { weight: 600, size: 12.5 });
  b += row(42, COLOR.fit, '켜고 끌 때 한 번씩', '구조 — 대개 정상', '소스→앰프 순서, 끌 땐 역순, 볼륨 ↓', true);
  b += row(80, COLOR.accent, '절전 들어가고 나올 때', '장치 전원 관리', '사운드·USB 장치 절전 끄기', true);
  b += row(118, COLOR.accent, '재생 시작마다 툭', '외장 장치의 잠', '자동 대기 끄기 · 무음 유지', true);
  b += row(156, COLOR.over, '수시로 · 점점 크게', '접촉 · 노화', '케이블·단자 교체 실험 → 점검', true);
  b += t(24, 206, '위 셋은 전원 상태가 바뀌는 순간에만 납니다 — 때와 무관하게 난다면 구조가 아니라 부품 쪽입니다', { size: 10, fill: COLOR.mute });
  return figure(
    '스피커 퍽 소리 — 언제 나는가로 가르기',
    W, 218, b,
    '켜고 끌 때의 퍽은 전압 변화가 증폭된 구조적인 소리라 순서와 볼륨으로 줄이고, 절전·재생 시작마다 난다면 장치의 잠, 때와 무관하면 접촉·노화 갈래입니다.'
  );
}

function monitorWhineProbe() {
  const W = 640;
  const probe = (x, fill, l1, l2, l3) => {
    let s = rect(x, 44, 186, 44, COLOR.soft, { r: 8, stroke: COLOR.line });
    s += t(x + 93, 62, l1, { anchor: 'middle', size: 10.5, weight: 700, fill: COLOR.text });
    s += t(x + 93, 79, l2, { anchor: 'middle', size: 9.2, fill: COLOR.mute });
    s += t(x + 93, 104, '↓', { anchor: 'middle', size: 13, fill: COLOR.mute });
    s += rect(x, 112, 186, 44, fill, { r: 8 });
    const parts = l3.split('|');
    s += t(x + 93, 130, parts[0], { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
    s += t(x + 93, 147, parts[1], { anchor: 'middle', size: 9.2, fill: '#fff' });
    return s;
  };
  let b = '';
  b += t(24, 24, '고주파음은 전원부·백라이트 구동부의 진동음 — 세 동작으로 출처가 갈립니다', { weight: 600, size: 12.5 });
  b += probe(24, COLOR.fit, '① 밝기를 올렸다 내렸다', '소리가 따라 변하나?', '백라이트 구동부|조용한 밝기 구간에서 쓰기');
  b += probe(227, COLOR.accent, '② 어댑터·본체 뒤에 귀', '어디서 나나?', '전원부 코일|콘센트 바꾸기 · 어댑터 멀리');
  b += probe(430, COLOR.over, '③ 모니터를 꺼 본다', '꺼도 나나?', '대기 전원부|멀티탭 스위치로 끊기');
  b += t(24, 184, '점검 신호는 따로 — 몇 주 새 커짐 · 화면 깜빡임 동반 · 어댑터 과열 · 한 음으로 고정된 큰 "삐"', { size: 10, fill: COLOR.mute });
  return figure(
    '모니터 고주파음 — 세 동작으로 출처 가르기',
    W, 196, b,
    '모니터 고주파음은 밝기를 움직여 변하면 백라이트 구동부, 변하지 않고 어댑터·본체 뒤에서 나면 전원부, 꺼도 나면 대기 전원부입니다. 출처마다 줄이는 방법이 다릅니다.'
  );
}

function shutdownStallLadder() {
  const W = 640;
  const steps = ['화면 끔', '앱·서비스 종료', '메모리 저장(빠른 시작)', '"전원 끊어" 신호'];
  let b = '';
  b += t(24, 24, '종료는 화면이 꺼진 뒤에도 이어집니다 — 팬이 돈다 = 마지막 신호가 아직 안 갔다', { weight: 600, size: 12.5 });
  steps.forEach((s, i) => {
    const x = 24 + i * 150;
    b += rect(x, 42, 136, 34, i === 3 ? COLOR.fit : COLOR.soft, { r: 6, stroke: i === 3 ? COLOR.fit : COLOR.line });
    b += t(x + 68, 63, s, { anchor: 'middle', size: 9.8, weight: 600, fill: i === 3 ? '#fff' : COLOR.text });
    if (i < 3) b += t(x + 143, 63, '→', { anchor: 'middle', size: 12, fill: COLOR.mute });
  });
  b += t(24, 100, '전원 표시등으로 층을 가릅니다', { size: 10, weight: 600, fill: COLOR.text });
  b += rect(24, 110, 290, 58, COLOR.accent, { r: 8 });
  b += t(169, 130, '표시등 켜진 채 팬만 돈다', { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
  b += t(169, 147, '① 윈도우가 걸림', { anchor: 'middle', size: 9.6, fill: '#fff' });
  b += t(169, 161, '빠른 시작 → 앱·드라이버 → USB 장치', { anchor: 'middle', size: 9.2, fill: '#fff' });
  b += rect(326, 110, 290, 58, COLOR.over, { r: 8 });
  b += t(471, 130, '표시등 꺼졌는데 팬만 돈다', { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
  b += t(471, 147, '② 보드가 돌림', { anchor: 'middle', size: 9.6, fill: '#fff' });
  b += t(471, 161, '종료 후 팬 설정 → 차단 신호(점검)', { anchor: 'middle', size: 9.2, fill: '#fff' });
  b += t(24, 192, '화면 꺼진 뒤 몇 초~수십 초의 팬은 저장 작업 중인 정상 — 저장장치 불빛이 조용해진 뒤에만 전원 버튼을 길게 누릅니다', { size: 10, fill: COLOR.mute });
  return figure(
    '종료 후 팬 — 절차의 어디서 멈췄나',
    W, 204, b,
    '종료는 화면이 꺼진 뒤에도 앱 종료·메모리 저장·전원 차단 신호 순으로 이어집니다. 전원 표시등이 켜진 채면 윈도우가 걸린 것, 꺼졌는데 팬만 돌면 보드 쪽입니다.'
  );
}

function clickWhenWhere() {
  const W = 640;
  const cell = (x, y, w, fill, l1, l2, dark) => {
    let s = rect(x, y, w, 50, fill, { r: 8, stroke: dark ? fill : COLOR.line });
    s += t(x + w / 2, y + 21, l1, { anchor: 'middle', size: 10.5, weight: 700, fill: dark ? '#fff' : COLOR.text });
    s += t(x + w / 2, y + 39, l2, { anchor: 'middle', size: 9.2, fill: dark ? '#fff' : COLOR.mute });
    return s;
  };
  let b = '';
  b += t(24, 24, '딸깍이 다 같은 딸깍이 아닙니다 — 언제, 어디서 나는가로 넷으로 갈립니다', { weight: 600, size: 12.5 });
  b += t(24, 48, '언제', { size: 9.6, fill: COLOR.mute });
  b += t(176, 48, '어디서', { size: 9.6, fill: COLOR.mute });
  b += t(328, 48, '판정', { size: 9.6, fill: COLOR.mute });
  const rows = [
    ['켜거나 끌 때 한 번', '파워·보드 쪽', '정상 — 스위치(릴레이)의 인사', COLOR.fit],
    ['사용 중 반복, 읽기 느려짐', '하드디스크 쪽', '⚠ 경고 — 백업부터', COLOR.over],
    ['부하 걸 때 틱틱', '팬 근처', '간섭 — 케이블·먼지', COLOR.accent],
    ['식거나 데워질 때 한두 번', '케이스 판', '무해 — 열팽창음', COLOR.soft],
  ];
  rows.forEach((r, i) => {
    const y = 56 + i * 58;
    const dark = r[3] !== COLOR.soft;
    b += cell(24, y, 140, r[3], r[0].split(', ')[0], r[0].split(', ')[1] || '', dark);
    b += t(170, y + 29, '+', { size: 12, fill: COLOR.mute });
    b += cell(184, y, 130, r[3], r[1], '', dark);
    b += t(320, y + 29, '→', { size: 12, fill: COLOR.mute });
    b += rect(336, y, 280, 50, COLOR.soft, { r: 8, stroke: COLOR.line });
    b += t(476, y + 30, r[2], { anchor: 'middle', size: 10.5, weight: 600, fill: COLOR.text });
  });
  b += t(24, 300, 'SSD만 있는 구성이면 하드디스크 갈래는 제외 — 팬·릴레이·열팽창 중에서 찾습니다', { size: 10, fill: COLOR.mute });
  return figure(
    '본체 딸깍 — 때와 출처로 가르기',
    W, 312, b,
    '켜고 끌 때 한 번은 스위치 소리, 사용 중 하드디스크 쪽 반복은 백업이 먼저인 경고, 부하 때 틱틱은 팬 간섭, 온도 변할 때 한두 번은 열팽창음입니다.'
  );
}

function beepPatternRead() {
  const W = 640;
  const dot = (x, y, w, fill) => rect(x, y, w, 14, fill, { r: 3 });
  const row = (y, fill, beeps, label, verdict, dark) => {
    let s = '';
    let x = 24;
    beeps.forEach(len => { s += dot(x, y + 8, len, fill); x += len + 8; });
    if (!beeps.length) s += t(24, y + 19, '(소리 없음)', { size: 9.6, fill: COLOR.mute });
    s += t(170, y + 19, label, { size: 10, weight: 600, fill: COLOR.text });
    s += rect(356, y, 260, 30, dark ? fill : COLOR.soft, { r: 6, stroke: dark ? fill : COLOR.line });
    s += t(486, y + 19, verdict, { anchor: 'middle', size: 10, weight: 600, fill: dark ? '#fff' : COLOR.text });
    return s;
  };
  let b = '';
  b += t(24, 24, '켤 때의 삐 — 횟수와 길이, 그리고 그 뒤 부팅이 되느냐로 읽습니다', { weight: 600, size: 12.5 });
  b += row(40, COLOR.fit, [16], '짧게 한 번 → 정상 부팅', '점검 통과 보고 — 정상', true);
  b += row(80, COLOR.fit, [], '소리 없음 → 정상 부팅', '스피커 없는 구성 — 정상', true);
  b += row(120, COLOR.over, [16, 16, 16], '반복 → 화면 안 뜸', '멈춘 단계 — 설명서 비프 표 대조', true);
  b += row(160, COLOR.over, [40, 16, 16], '길게·짧게 섞임 → 화면 안 뜸', '같은 멈춤 — 패턴은 보드마다 다름', true);
  b += row(200, COLOR.accent, [16], '켠 뒤 한참 뒤, 사용 중', '점검 소리 아님 — 유령 소리 수사', true);
  b += t(24, 250, '한 번이냐 아니냐 + 그 뒤 부팅이 되느냐 — 이 둘이면 패턴표를 외울 필요가 없습니다', { size: 10, fill: COLOR.mute });
  return figure(
    '켤 때 삐 — 패턴 읽기',
    W, 262, b,
    '켤 때 짧은 삐 한 번은 메인보드의 자체 점검 통과 보고라 정상이고, 소리가 없는 것도 정상입니다. 반복음과 화면 안 뜸이 함께일 때만 멈춘 단계를 말하는 신호입니다.'
  );
}

function phoneRfLeak() {
  const W = 640;
  let b = '';
  b += t(24, 24, '앰프는 입력에 들어온 전기 변화를 가리지 않고 증폭합니다 — 음악도, 전파도', { weight: 600, size: 12.5 });
  b += rect(24, 46, 110, 50, COLOR.over, { r: 8 });
  b += t(79, 66, '휴대폰', { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
  b += t(79, 84, '기지국과 교신 중', { anchor: 'middle', size: 9.2, fill: '#fff' });
  b += t(160, 60, '))) 전파', { size: 10, fill: COLOR.over, weight: 600 });
  b += t(160, 84, '케이블·입력단에 유도', { size: 9.2, fill: COLOR.mute });
  b += rect(290, 46, 150, 50, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(365, 66, '앰프 입력단', { anchor: 'middle', size: 10.5, weight: 700, fill: COLOR.text });
  b += t(365, 84, '안테나처럼 받아들임', { anchor: 'middle', size: 9.2, fill: COLOR.mute });
  b += t(455, 74, '→ 증폭 →', { size: 10, fill: COLOR.mute });
  b += rect(528, 46, 88, 50, COLOR.accent, { r: 8 });
  b += t(572, 66, '스피커', { anchor: 'middle', size: 10.5, weight: 700, fill: '#fff' });
  b += t(572, 84, '"두두둑"', { anchor: 'middle', size: 9.2, fill: '#fff' });
  b += t(24, 124, '줄이는 순서', { size: 10, weight: 600, fill: COLOR.text });
  const steps = ['① 거리 — 팔 길이 이상, 스피커 뒤쪽 피하기', '② 케이블 — 짧게, 전원선과 떼어 배선', '③ 경로 — 블루투스·USB·광으로 디지털화'];
  steps.forEach((s, i) => {
    b += rect(24 + i * 200, 132, 190, 30, i === 2 ? COLOR.fit : COLOR.soft, { r: 6, stroke: i === 2 ? COLOR.fit : COLOR.line });
    b += t(119 + i * 200, 151, s, { anchor: 'middle', size: 9.4, weight: 600, fill: i === 2 ? '#fff' : COLOR.text });
  });
  b += t(24, 184, '판정은 1분 — 휴대폰을 멀리 두거나 비행기 모드로 두고 사라지면 확정, 그대로면 다른 잡음', { size: 10, fill: COLOR.mute });
  return figure(
    '휴대폰 전파가 스피커 소리로 새는 길',
    W, 196, b,
    '휴대폰이 기지국과 교신하는 전파가 스피커 앰프의 입력단과 케이블에 유도되어 증폭되면 "두두둑" 소리가 됩니다. 거리·케이블·디지털 경로 순서로 줄입니다.'
  );
}

function wirelessLagLadder() {
  const W = 640;
  const step = (x, fill, num, l1, l2, dark) => {
    let s = rect(x, 44, 144, 64, fill, { r: 8, stroke: dark ? fill : COLOR.line });
    s += t(x + 72, 64, num, { anchor: 'middle', size: 10.5, weight: 700, fill: dark ? '#fff' : COLOR.text });
    s += t(x + 72, 81, l1, { anchor: 'middle', size: 9.4, fill: dark ? '#fff' : COLOR.mute });
    s += t(x + 72, 97, l2, { anchor: 'middle', size: 9.4, fill: dark ? '#fff' : COLOR.mute });
    return s;
  };
  let b = '';
  b += t(24, 24, '무선 마우스 끊김 — 공짜 실험부터, 싼 순서대로', { weight: 600, size: 12.5 });
  b += step(24, COLOR.fit, '① 배터리', '새 건전지·완충 뒤 비교', '다 닳기 전에 먼저 옴', true);
  b += t(176, 80, '→', { size: 12, fill: COLOR.mute });
  b += step(190, COLOR.fit, '② 전파 길', '동글을 앞·가까이로', '책상 뒤 금속·거리 치우기', true);
  b += t(342, 80, '→', { size: 12, fill: COLOR.mute });
  b += step(356, COLOR.accent, '③ 옆자리 USB 3.0', '파란 포트 옆이면 옮기기', '2.4GHz와 부딪히는 조합', true);
  b += t(508, 80, '→', { size: 12, fill: COLOR.mute });
  b += rect(522, 44, 94, 64, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(569, 64, '④ 격리', { anchor: 'middle', size: 10.5, weight: 700, fill: COLOR.text });
  b += t(569, 81, '다른 PC·', { anchor: 'middle', size: 9.4, fill: COLOR.mute });
  b += t(569, 97, '다른 마우스', { anchor: 'middle', size: 9.4, fill: COLOR.mute });
  b += rect(24, 124, 592, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(320, 143, '⑤ 소프트웨어 — USB 선택적 절전 끄기 · 수신기 드라이버 · 전원 관리 "끌 수 있음" 해제', { anchor: 'middle', size: 9.8, weight: 600, fill: COLOR.text });
  b += t(24, 178, '격리에서 "다른 컴퓨터에서는 멀쩡"이면 컴퓨터 쪽(③·⑤), "어디서나 끊김"이면 마우스 쪽(①·수명)입니다', { size: 10, fill: COLOR.mute });
  return figure(
    '무선 마우스 끊김 — 진단 사다리',
    W, 190, b,
    '무선 마우스가 끊길 때는 배터리 → 동글의 전파 길 → 옆자리 USB 3.0 간섭 → 격리 → 소프트웨어(절전·드라이버) 순서로 봅니다. 공짜 실험이 앞에 옵니다.'
  );
}

function touchVsSensor() {
  const W = 640;
  let b = '';
  b += t(24, 24, '손의 온도계와 부품의 온도계는 눈금이 다릅니다', { weight: 600, size: 12.5 });
  b += t(24, 50, '손이 느끼는 것', { size: 9.6, fill: COLOR.mute });
  b += rect(24, 56, 592, 22, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += rect(24, 56, 120, 22, COLOR.fit, { r: 6 });
  b += rect(144, 56, 110, 22, COLOR.accent, { r: 0 });
  b += rect(254, 56, 362, 22, COLOR.over, { r: 6 });
  b += t(84, 71, '미지근', { anchor: 'middle', size: 9.6, weight: 600, fill: '#fff' });
  b += t(199, 71, '따뜻', { anchor: 'middle', size: 9.6, weight: 600, fill: '#fff' });
  b += t(435, 71, '"앗" — 오래 못 댐', { anchor: 'middle', size: 9.6, weight: 600, fill: '#fff' });
  b += t(24, 104, '부품이 느끼는 것 (센서 눈금)', { size: 9.6, fill: COLOR.mute });
  b += rect(24, 110, 592, 22, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += rect(24, 110, 440, 22, COLOR.fit, { r: 6 });
  b += rect(464, 110, 100, 22, COLOR.accent, { r: 0 });
  b += rect(564, 110, 52, 22, COLOR.over, { r: 6 });
  b += t(244, 125, '평범한 동작 범위 — 평형이면 정상', { anchor: 'middle', size: 9.6, weight: 600, fill: '#fff' });
  b += t(514, 125, '높음', { anchor: 'middle', size: 9.6, weight: 600, fill: '#fff' });
  b += t(590, 125, '한계', { anchor: 'middle', size: 9.6, weight: 600, fill: '#fff' });
  b += t(24, 158, '손이 "앗" 하는 구간 대부분이 부품에겐 평범한 범위 안 — 그래서 판정은 센서(GPU·핫스팟·메모리 온도)로 합니다', { size: 10, fill: COLOR.mute });
  b += t(24, 176, '예외는 뒷판이 아니라 전원 케이블·커넥터가 뜨거울 때 — 열이 빠져나오는 게 아니라 만들어지는 것이라 별개 경고', { size: 10, fill: COLOR.over });
  return figure(
    '백플레이트 뜨거움 — 손 vs 센서',
    W, 188, b,
    '손은 체온보다 조금만 높아도 뜨겁다고 느끼지만 부품의 정상 동작 범위는 그보다 훨씬 넓습니다. 뒷판이 뜨거운 건 대개 열이 빠져나오는 설계의 흔적이고, 판정은 센서 숫자로 합니다.'
  );
}

function resonanceTwoCulprits() {
  const W = 640;
  let b = '';
  b += t(24, 24, '웅웅 소리엔 범인이 둘 — 떨게 만드는 것과, 그걸 키우는 것', { weight: 600, size: 12.5 });
  b += rect(24, 44, 190, 64, COLOR.accent, { r: 8 });
  b += t(119, 66, '진동원', { anchor: 'middle', size: 11, weight: 700, fill: '#fff' });
  b += t(119, 84, '팬 · 하드디스크 · 파워 팬', { anchor: 'middle', size: 9.4, fill: '#fff' });
  b += t(119, 99, '작은 떨림을 만듦', { anchor: 'middle', size: 9.4, fill: '#fff' });
  b += t(232, 80, '→ 전달 →', { size: 10.5, fill: COLOR.mute });
  b += rect(306, 44, 190, 64, COLOR.over, { r: 8 });
  b += t(401, 66, '확성판', { anchor: 'middle', size: 11, weight: 700, fill: '#fff' });
  b += t(401, 84, '케이스 옆판 · 뚜껑 · 베이', { anchor: 'middle', size: 9.4, fill: '#fff' });
  b += t(401, 99, '넓은 철판이 소리로 키움', { anchor: 'middle', size: 9.4, fill: '#fff' });
  b += t(514, 80, '→', { size: 12, fill: COLOR.mute });
  b += rect(532, 44, 84, 64, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(574, 80, '웅웅~', { anchor: 'middle', size: 11, weight: 700, fill: COLOR.text });
  b += t(24, 136, '판정은 손바닥 하나 — 옆판을 손으로 누르거나 가볍게 두드려 봅니다', { size: 10, weight: 600, fill: COLOR.text });
  b += rect(24, 146, 290, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(169, 165, '누르면 잦아듦 → 공진 갈래: 조이고·떼고·깔기', { anchor: 'middle', size: 9.6, fill: COLOR.text });
  b += rect(326, 146, 290, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(471, 165, '눌러도 그대로 → 진동원 갈래: 누가 떠는지 하나씩', { anchor: 'middle', size: 9.6, fill: COLOR.text });
  b += t(24, 200, '때리면 멈췄다 재발하는 건 공진의 지문 — 임시방편 말고 나사·접점을 손봅니다', { size: 10, fill: COLOR.mute });
  return figure(
    '웅웅 떨림 — 진동원과 확성판',
    W, 212, b,
    '웅웅 소리는 작은 진동을 만드는 부품과 그것을 키우는 케이스 철판이 함께 냅니다. 옆판을 손으로 눌러 잦아들면 공진 갈래, 그대로면 진동원 갈래입니다.'
  );
}

function shineTwoKinds() {
  const W = 640;
  const col = (x, fill, title, l1, l2, verdict) => {
    let s = rect(x, 44, 290, 56, fill, { r: 8 });
    s += t(x + 145, 65, title, { anchor: 'middle', size: 11, weight: 700, fill: '#fff' });
    s += t(x + 145, 83, l1, { anchor: 'middle', size: 9.4, fill: '#fff' });
    s += t(x + 145, 118, '↓ 닦아 보면', { anchor: 'middle', size: 9.6, fill: COLOR.mute });
    s += rect(x, 128, 290, 48, COLOR.soft, { r: 8, stroke: COLOR.line });
    s += t(x + 145, 148, l2, { anchor: 'middle', size: 10, weight: 700, fill: COLOR.text });
    s += t(x + 145, 166, verdict, { anchor: 'middle', size: 9.4, fill: COLOR.mute });
    return s;
  };
  let b = '';
  b += t(24, 24, '같은 번들거림, 다른 두 가지 — 때인가 마모인가', { weight: 600, size: 12.5 });
  b += col(24, COLOR.accent, '손기름이 쌓임', '피지·땀이 표면에 얇게 발려 반사', '윤이 사라짐 → 때', '닦고, 손 씻기·간식 분리로 늦추기');
  b += col(326, COLOR.over, '표면이 닳음', '미세 요철이 갈려 거울처럼 매끈', '그대로 반질 → 마모', '고장 아님 — 그대로 쓰거나 키캡 교체');
  b += t(24, 200, '조금 나아지고 남는다면 둘이 겹친 것 — 오래 쓴 키보드가 대개 여기입니다. 알코올·강한 세제는 각인·코팅에 따라 손상될 수 있어 물부터', { size: 10, fill: COLOR.mute });
  return figure(
    '키캡 번들거림 — 닦이는 것과 안 닦이는 것',
    W, 212, b,
    '번들거림은 손기름이 쌓인 것과 표면이 닳은 것 두 가지가 같은 모습으로 나타납니다. 닦아서 사라지면 때, 그대로면 마모이며 처방이 다릅니다.'
  );
}

function keyboardFaceTwoKinds() {
  const W = 640;
  const panel = (x, fill, title, l1, l2, l3) => {
    let s = rect(x, 44, 290, 72, fill, { r: 8 });
    s += t(x + 145, 65, title, { anchor: 'middle', size: 11, weight: 700, fill: '#fff' });
    s += t(x + 145, 84, l1, { anchor: 'middle', size: 9.4, fill: '#fff' });
    s += t(x + 145, 101, l2, { anchor: 'middle', size: 9.4, fill: '#fff' });
    s += t(x + 145, 134, '↓ 키스킨을 덮으면', { anchor: 'middle', size: 9.6, fill: COLOR.mute });
    s += rect(x, 144, 290, 34, COLOR.soft, { r: 8, stroke: COLOR.line });
    s += t(x + 145, 165, l3, { anchor: 'middle', size: 10, weight: 600, fill: COLOR.text });
    return s;
  };
  let b = '';
  b += t(24, 24, '키스킨의 답은 노트북마다 다릅니다 — 키보드 면이 통로인가, 막혀 있는가', { weight: 600, size: 12.5 });
  b += panel(24, COLOR.over, '통로형', '키 틈새로 공기를 빨아들이거나 열을 흘림', '얇은 고성능·게이밍 노트북에서 흔함', '통풍구에 이불 — 발열·팬 소음 ↑');
  b += panel(326, COLOR.fit, '밀폐형', '키보드 아래가 막혀 공기가 거의 안 드나듦', '"몇 년째 잘만 쓴다"의 주인공들', '열 경로 그대로 — 덮어도 무방');
  b += t(24, 204, '5분 판정 — 부하를 건 뒤 키보드 면에 손바닥: 틈새로 따뜻한 기운·미세한 바람이 느껴지면 통로형, 판만 미지근하면 밀폐형', { size: 10, fill: COLOR.mute });
  return figure(
    '키보드 면 — 통로형과 밀폐형',
    W, 216, b,
    '노트북 키보드 면은 설계에 따라 공기가 드나드는 통로형과 막힌 밀폐형으로 갈립니다. 통로형에 키스킨을 덮으면 발열과 팬 소음이 늘 수 있고, 판정은 부하를 건 뒤 손바닥으로 합니다.'
  );
}

function palmrestThreeWears() {
  const W = 640;
  const col = (x, fill, title, cause, back, act) => {
    let s = rect(x, 44, 190, 62, fill, { r: 8 });
    s += t(x + 95, 65, title, { anchor: 'middle', size: 11, weight: 700, fill: '#fff' });
    s += t(x + 95, 84, cause, { anchor: 'middle', size: 9.2, fill: '#fff' });
    s += t(x + 95, 99, back, { anchor: 'middle', size: 9.2, fill: '#fff' });
    s += rect(x, 116, 190, 46, COLOR.soft, { r: 8, stroke: COLOR.line });
    const parts = act.split('|');
    s += t(x + 95, 135, parts[0], { anchor: 'middle', size: 9.6, weight: 600, fill: COLOR.text });
    s += t(x + 95, 152, parts[1], { anchor: 'middle', size: 9.2, fill: COLOR.mute });
    return s;
  };
  let b = '';
  b += t(24, 24, '같은 자리, 다른 세 가지 — 물기 짠 천으로 닦아 보면 1분 안에 갈립니다', { weight: 600, size: 12.5 });
  b += col(24, COLOR.accent, '변색', '땀·피지가 표면과 반응', '초기엔 닦임 · 오래되면 남음', '늦추기|손 씻기 · 보호시트 · 손목 받침');
  b += col(225, COLOR.over, '벗겨짐', '코팅·도장이 마찰·이물로 떨어짐', '되돌릴 수 없음 · 기능 무관', '그대로 또는 덮기|번짐만 막기');
  b += col(426, COLOR.fit, '끈적임', '부드러운 코팅이 시간·열로 열화', '닦아도 재발 · 진행형', '닦기 → 덮기|알코올은 신중히, 제거는 마지막');
  b += t(24, 190, '셋 다 외관의 일 — 노트북의 수명·성능과는 무관합니다. 알코올은 코팅을 더 녹일 수 있어 물 → 순한 세제 순서로', { size: 10, fill: COLOR.mute });
  return figure(
    '팜레스트 변색·벗겨짐·끈적임 — 세 가지 다른 일',
    W, 202, b,
    '손목 자리의 변색은 땀의 흔적, 벗겨짐은 코팅이 떠난 것, 끈적임은 코팅이 늙는 중입니다. 닦아 보면 1분 안에 갈리고, 때만 되돌릴 수 있으며 셋 다 성능·수명과 무관합니다.'
  );
}

function wobbleLever() {
  const W = 640;
  let b = '';
  b += t(24, 24, '떨리는 건 책상, 모니터는 그걸 확대해 보여주는 지렛대 끝', { weight: 600, size: 12.5 });
  b += rect(24, 150, 300, 14, COLOR.soft, { r: 3, stroke: COLOR.line });
  b += t(174, 182, '책상 상판 — 타이핑 진동이 퍼짐', { anchor: 'middle', size: 9.6, fill: COLOR.mute });
  b += rect(150, 90, 6, 60, COLOR.accent);
  b += rect(120, 60, 66, 34, COLOR.accent, { r: 4 });
  b += t(153, 81, '짧은 스탠드', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += t(153, 48, '↔ 작게', { anchor: 'middle', size: 9.4, fill: COLOR.accent });
  b += rect(260, 56, 6, 94, COLOR.over);
  b += rect(230, 26, 66, 34, COLOR.over, { r: 4 });
  b += t(263, 47, '긴 암', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += t(263, 16, '↔↔ 크게', { anchor: 'middle', size: 9.4, fill: COLOR.over });
  b += t(344, 56, '손 두 번으로 가르기', { size: 10, weight: 600, fill: COLOR.text });
  b += rect(344, 66, 272, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(480, 82, '① 책상에 손바닥 → 떨림이 느껴짐', { anchor: 'middle', size: 9.4, weight: 600, fill: COLOR.text });
  b += t(480, 98, '책상 갈래: 다리 수평 → 볼트 → 벽 밀착', { anchor: 'middle', size: 9, fill: COLOR.mute });
  b += rect(344, 114, 272, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(480, 130, '② 모니터만 살짝 밀기 → 흐느적·유격', { anchor: 'middle', size: 9.4, weight: 600, fill: COLOR.text });
  b += t(480, 146, '거치 갈래: 클램프·관절 짧게·넓은 받침', { anchor: 'middle', size: 9, fill: COLOR.mute });
  b += t(344, 178, '둘 다라면 책상부터 — 원인을 두고 확대경만 손보면 남습니다', { size: 9.6, fill: COLOR.mute });
  return figure(
    '모니터 흔들림 — 지렛대 구조',
    W, 194, b,
    '타이핑 진동은 책상 상판을 타고 스탠드·암을 따라 올라가며, 지렛대가 길수록 모니터 끝의 흔들림이 커집니다. 책상에 손을 올려 보고 모니터만 밀어 보면 책상 갈래와 거치 갈래가 갈립니다.'
  );
}

/** gpu-sag-support — 외팔보 구조와 "수평으로 받치기" 기준 */
function sagCantilever() {
  const W = 640;
  let b = '';
  b += t(24, 24, '카드는 한쪽 끝의 두 점(브래킷·슬롯)에만 매달린 외팔보', { weight: 600, size: 12.5 });
  // 가벼운 2팬 — 수평
  b += t(24, 52, '가벼운 2팬', { size: 9.6, weight: 600, fill: COLOR.fit });
  b += rect(28, 58, 7, 46, COLOR.text, { r: 1 });
  b += t(31, 116, '브래킷', { anchor: 'middle', size: 8.4, fill: COLOR.mute });
  b += rect(35, 70, 150, 10, COLOR.fit, { r: 2 });
  b += rect(40, 80, 44, 7, COLOR.accent, { r: 1 });
  b += t(62, 97, '슬롯', { anchor: 'middle', size: 8.4, fill: COLOR.mute });
  b += t(195, 79, '수평 유지 — 지지대 불필요', { size: 9.4, fill: COLOR.mute });
  // 무거운 3팬 — 끝이 처짐
  b += t(24, 134, '길고 무거운 3팬', { size: 9.6, weight: 600, fill: COLOR.over });
  b += rect(28, 140, 7, 46, COLOR.text, { r: 1 });
  b += `<path d="M35 150 L150 150 Q230 150 290 172 L290 183 Q230 161 150 160 L35 160 Z" fill="${COLOR.over}"/>`;
  b += rect(40, 160, 44, 7, COLOR.accent, { r: 1 });
  b += t(200, 142, '끝이 처짐 → 판단 대상', { size: 9.4, fill: COLOR.over });
  b += t(100, 180, '무게가 슬롯 한 점을 수년간 누름', { size: 8.8, fill: COLOR.mute });
  // 오른쪽 — 설치 기준
  b += t(340, 52, '지지대 설치 기준', { size: 10, weight: 600, fill: COLOR.text });
  b += rect(340, 62, 276, 44, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(478, 80, '✓ 카드가 수평이 되는 높이에서 받친다', { anchor: 'middle', size: 9.4, weight: 600, fill: COLOR.fit });
  b += t(478, 97, '이미 굳은 변형은 지금 높이에서 그대로', { anchor: 'middle', size: 9, fill: COLOR.mute });
  b += rect(340, 114, 276, 44, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(478, 132, '✗ 끝을 위로 밀어 올린다', { anchor: 'middle', size: 9.4, weight: 600, fill: COLOR.over });
  b += t(478, 149, '반대 방향 응력 — 처짐과 같은 부담', { anchor: 'middle', size: 9, fill: COLOR.mute });
  b += t(340, 180, '처짐 자체로 성능은 안 떨어짐 — 위험은 수년의 슬롯·기판 부담', { size: 9.2, fill: COLOR.mute });
  return figure(
    '그래픽카드 처짐 — 외팔보 구조와 받치는 기준',
    W, 194, b,
    '카드는 브래킷과 슬롯 두 점에만 고정된 외팔보라 길고 무거울수록 반대쪽 끝이 처집니다. 처짐 자체는 성능과 무관하고, 지지대는 카드가 수평이 되는 높이에서 받치되 위로 밀어 올리지 않는 것이 기준입니다.'
  );
}

/** laptop-hot-in-bag — 얕은 잠·깊은 잠과 가방 환경 */
function bagSleepDepth() {
  const W = 640;
  let b = '';
  b += t(24, 24, '덮개를 닫은 뒤 — 어떤 잠이냐에 따라 가방 안 결과가 갈립니다', { weight: 600, size: 12.5 });
  // 얕은 잠
  b += rect(24, 40, 190, 118, COLOR.soft, { r: 8, stroke: COLOR.over });
  b += t(119, 60, '절전(수면) — 얕은 잠', { anchor: 'middle', size: 10, weight: 600, fill: COLOR.over });
  b += t(119, 78, '전원 살아 있음 · 깨우기 신호에 반응', { anchor: 'middle', size: 8.8, fill: COLOR.mute });
  b += t(119, 96, '예약 작업 · 주변기기 · 네트워크', { anchor: 'middle', size: 8.8, fill: COLOR.mute });
  b += rect(44, 108, 150, 36, COLOR.over, { r: 5 });
  b += t(119, 123, '가방 안에서 깨어남', { anchor: 'middle', size: 9.4, weight: 600, fill: '#fff' });
  b += t(119, 137, '흡배기 막힘 → 후끈 + 방전', { anchor: 'middle', size: 8.8, fill: '#fff' });
  // 깊은 잠
  b += rect(226, 40, 190, 118, COLOR.soft, { r: 8, stroke: COLOR.fit });
  b += t(321, 60, '최대 절전·종료 — 깊은 잠', { anchor: 'middle', size: 10, weight: 600, fill: COLOR.fit });
  b += t(321, 78, '작업 저장 후 전원 차단', { anchor: 'middle', size: 8.8, fill: COLOR.mute });
  b += t(321, 96, '깨우기 신호에 반응 없음', { anchor: 'middle', size: 8.8, fill: COLOR.mute });
  b += rect(246, 108, 150, 36, COLOR.fit, { r: 5 });
  b += t(321, 123, '가방 안에서 못 깨어남', { anchor: 'middle', size: 9.4, weight: 600, fill: '#fff' });
  b += t(321, 137, '열었을 때 작업은 그대로', { anchor: 'middle', size: 8.8, fill: '#fff' });
  // 넣기 전 3초
  b += rect(428, 40, 188, 118, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(522, 60, '넣기 전 3초 확인', { anchor: 'middle', size: 10, weight: 600, fill: COLOR.text });
  b += t(522, 80, '① 팬 소리가 멎었나', { anchor: 'middle', size: 9, fill: COLOR.text });
  b += t(522, 98, '② 전원 표시등이 절전 표시로', { anchor: 'middle', size: 9, fill: COLOR.text });
  b += t(522, 116, '   (깜빡임·소등 — 제품마다 다름)', { anchor: 'middle', size: 8.4, fill: COLOR.mute });
  b += t(522, 140, '닫은 직후 잠깐 도는 건 정상', { anchor: 'middle', size: 8.8, fill: COLOR.mute });
  b += t(24, 180, '역할 분담 — 책상 위 잠깐은 절전, 가방에 넣고 이동할 땐 깊은 잠(최대 절전 또는 종료)', { size: 9.4, fill: COLOR.mute });
  return figure(
    '가방 속 발열 — 얕은 잠과 깊은 잠',
    W, 194, b,
    '절전은 전원이 살아 있어 깨우기 신호에 반응하는 얕은 잠이라 가방 안에서 깨어나 발열·방전으로 이어질 수 있습니다. 최대 절전이나 종료는 전원이 차단된 깊은 잠이라 가방에서 깨어나지 않고, 넣기 전 팬과 표시등을 확인하는 3초가 습관의 핵심입니다.'
  );
}

/** pc-burning-smell — 차단이 먼저, 판정은 끈 뒤 */
function smellOrderFork() {
  const W = 640;
  let b = '';
  b += t(24, 24, '타는 냄새 — 이 증상만은 진단보다 차단이 먼저', { weight: 600, size: 12.5 });
  b += rect(24, 36, 592, 30, COLOR.over, { r: 6 });
  b += t(320, 55, '① 종료  →  콘센트(멀티탭) 분리  →  환기        — 판정은 그다음, 켠 채로 하는 판정은 늦을 수 있음', { anchor: 'middle', size: 9.6, weight: 600, fill: '#fff' });
  b += t(24, 86, '② 끈 상태에서 냄새의 종류와 위치로 가르기', { size: 10, weight: 600, fill: COLOR.text });
  const cols = [
    ['매캐한 탄내·플라스틱', '전기 부품 손상 정황', '원인 특정 전 재가동 금지', COLOR.over, '#fff'],
    ['새 제품의 옅은 냄새', '조립·교체 직후 며칠', '옅어지는 방향이면 정상 범위', COLOR.fit, '#fff'],
    ['먼지 데워지는 냄새', '히터 첫 가동 같은', '청소 신호 — 청소 후 재확인', COLOR.soft, COLOR.text],
    ['고무·마찰 + 팬 소리 변화', '케이블·이물이 날개에', '팬 주변 눈으로 확인', COLOR.soft, COLOR.text],
  ];
  cols.forEach((c, i) => {
    const x = 24 + i * 148;
    b += rect(x, 94, 140, 62, c[3], { r: 6, stroke: COLOR.line });
    b += t(x + 70, 112, c[0], { anchor: 'middle', size: 9.2, weight: 600, fill: c[4] });
    b += t(x + 70, 128, c[1], { anchor: 'middle', size: 8.4, fill: c[4] });
    b += t(x + 70, 146, c[2], { anchor: 'middle', size: 8.6, weight: 600, fill: c[4] });
  });
  b += t(24, 176, '③ 원인을 찾아 제거했을 때만 곁에서 지켜보며 재가동 — 원인 모른 채 사라진 냄새는 해결이 아니라 유보', { size: 9.4, fill: COLOR.mute });
  b += t(24, 190, '"작동은 잘 된다"는 판정 기준이 아님 — 부품은 완전히 죽기 전까지 겉으로는 멀쩡히 일하는 경우가 많음', { size: 8.8, fill: COLOR.mute });
  return figure(
    '타는 냄새 — 차단 먼저, 판정은 끈 뒤',
    W, 200, b,
    '냄새가 나는 중에는 종료와 콘센트 분리가 먼저이고, 판정은 끈 상태에서 냄새의 종류로 가릅니다. 매캐한 탄내는 원인 특정 전 재가동 금지, 새 제품 냄새는 옅어지는 방향 확인, 먼지 데움은 청소 신호, 마찰 냄새는 팬 주변 확인입니다.'
  );
}

/** monitor-yellow-tint — 갑자기(설정) vs 서서히(노화) */
function yellowSuddenSlow() {
  const W = 640;
  let b = '';
  b += t(24, 24, '화면이 누렇다 — 첫 질문은 "갑자기인가, 서서히인가"', { weight: 600, size: 12.5 });
  // 갑자기
  b += rect(24, 40, 368, 150, COLOR.soft, { r: 8, stroke: COLOR.fit });
  b += t(208, 60, '갑자기 (어제와 오늘이 다름) → 설정·모드 갈래', { anchor: 'middle', size: 10, weight: 600, fill: COLOR.fit });
  b += rect(40, 70, 336, 22, COLOR.fit, { r: 4 });
  b += t(208, 85, '① 윈도우 야간 모드 — "저녁만 되면" = 예약의 지문', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += rect(40, 98, 336, 22, COLOR.fit, { r: 4 });
  b += t(208, 113, '② 모니터 OSD — 리더·독서 모드, 색온도 \'따뜻하게\'', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += rect(40, 126, 336, 22, COLOR.fit, { r: 4 });
  b += t(208, 141, '③ 윈도우 색 필터 · HDR 조합', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += t(208, 166, '격리: 스크린샷을 폰에서 열어 정상이면 → 설정·모니터 쪽', { anchor: 'middle', size: 8.8, fill: COLOR.text });
  b += t(208, 181, '두 대 중 한쪽만 누렇다면 → 그 모니터의 OSD', { anchor: 'middle', size: 8.8, fill: COLOR.mute });
  // 서서히
  b += rect(404, 40, 212, 150, COLOR.soft, { r: 8, stroke: COLOR.over });
  b += t(510, 60, '서서히 (몇 달·몇 년) → 노화 갈래', { anchor: 'middle', size: 10, weight: 600, fill: COLOR.over });
  b += t(510, 84, '백라이트가 나이 듦', { anchor: 'middle', size: 9.2, weight: 600, fill: COLOR.text });
  b += t(510, 100, '어두워지며 누레지는 방향', { anchor: 'middle', size: 8.8, fill: COLOR.mute });
  b += t(510, 116, '새 화면 옆에 두면 보임', { anchor: 'middle', size: 8.8, fill: COLOR.mute });
  b += rect(420, 128, 180, 22, COLOR.over, { r: 4 });
  b += t(510, 143, '되돌리는 설정 없음 → 교체 저울', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += t(510, 170, '색이 아니라 줄·깜빡임이면', { anchor: 'middle', size: 8.6, fill: COLOR.mute });
  b += t(510, 183, '고장 신호 — 케이블 격리부터', { anchor: 'middle', size: 8.6, fill: COLOR.mute });
  return figure(
    '누런 화면 — 갑자기면 설정, 서서히면 노화',
    W, 200, b,
    '어제와 오늘이 다를 만큼 갑자기 누레졌다면 야간 모드, 모니터 리더 모드와 색온도, 색 필터와 HDR 순으로 설정을 끄고, 스크린샷을 다른 기기에서 열어 정상이면 설정 갈래로 확정합니다. 몇 달에 걸쳐 서서히 바랬다면 백라이트 노화라 되돌리는 설정이 없고 교체를 저울질합니다.'
  );
}

/** spacebar-rattle — 긴 키 아래 철심 구조와 세 질문 */
function stabilizerWire() {
  const W = 640;
  let b = '';
  b += t(24, 24, '긴 키에만 있는 부품 — 소리를 내는 건 스위치가 아니라 철심', { weight: 600, size: 12.5 });
  // 긴 키 단면
  b += rect(24, 46, 300, 22, COLOR.text, { r: 5 });
  b += t(174, 61, '스페이스바 키캡', { anchor: 'middle', size: 9.4, weight: 600, fill: '#fff' });
  b += rect(160, 72, 28, 30, COLOR.accent, { r: 3 });
  b += t(174, 114, '스위치(가운데)', { anchor: 'middle', size: 8.4, fill: COLOR.mute });
  b += rect(48, 72, 16, 30, COLOR.over, { r: 3 });
  b += rect(284, 72, 16, 30, COLOR.over, { r: 3 });
  b += rect(56, 100, 236, 4, COLOR.over, { r: 2 });
  b += rect(56, 100, 4, 14, COLOR.over);
  b += rect(288, 100, 4, 14, COLOR.over);
  b += t(56, 128, '양쪽 기둥 + 철심(와이어) = 스테빌라이저', { size: 8.8, weight: 600, fill: COLOR.over });
  b += t(56, 142, '한쪽만 눌러도 기울지 않게 양끝을 같이 내림', { size: 8.4, fill: COLOR.mute });
  b += t(24, 166, '유격: 철심이 기둥 안에서 놀면 달그락·쇳소리 (윤활로 안 고쳐짐)', { size: 8.8, fill: COLOR.text });
  b += t(24, 182, '마찰: 철심이 마른 채 긁히면 뻑뻑·찍찍 (윤활이 정답)', { size: 8.8, fill: COLOR.text });
  // 세 질문
  b += t(344, 50, '세 질문으로 가르기', { size: 10, weight: 600, fill: COLOR.text });
  const q = [
    ['① 어느 키', '긴 키만 → 철심 / 모든 키 → 스위치·책상 울림'],
    ['② 어디 눌렀나', '양끝 → 유격 / 어디서나 뻑뻑 → 마찰'],
    ['③ 언제', '뗄 때 한 번 더 → 유격 / 누르는 동안 끌림 → 마찰'],
  ];
  q.forEach((r, i) => {
    const y = 60 + i * 40;
    b += rect(344, y, 272, 34, COLOR.soft, { r: 6, stroke: COLOR.line });
    b += t(354, y + 14, r[0], { size: 9.2, weight: 600, fill: COLOR.text });
    b += t(354, y + 27, r[1], { size: 8.4, fill: COLOR.mute });
  });
  b += t(344, 186, '순서: 긴 키 확인 → 키캡 빼서 결합 확인 → 그다음 윤활', { size: 8.8, weight: 600, fill: COLOR.fit });
  return figure(
    '긴 키 소리 — 철심 구조와 세 질문',
    W, 196, b,
    '스페이스바·엔터 같은 긴 키에는 양끝을 같이 내리는 철심과 기둥(스테빌라이저)이 들어 있어 이 키들만 소리가 다릅니다. 긴 키만인지, 양끝을 눌렀을 때인지, 뗄 때인지로 유격과 마찰을 가르고, 결합 확인 뒤에 윤활하는 순서입니다.'
  );
}

/** mouse-wheel-jump — 항상 반대(설정) vs 가끔 튐(인코더) */
function wheelAlwaysSometimes() {
  const W = 640;
  let b = '';
  b += t(24, 24, '휠이 이상하다 — 가르는 질문은 하나, "항상인가 가끔인가"', { weight: 600, size: 12.5 });
  // 항상
  b += rect(24, 40, 290, 150, COLOR.soft, { r: 8, stroke: COLOR.fit });
  b += t(169, 60, '항상 · 일정하게 반대 → 설정 갈래', { anchor: 'middle', size: 10, weight: 600, fill: COLOR.fit });
  b += t(169, 80, '부품이 이렇게 고장 날 방법은 없음', { anchor: 'middle', size: 8.8, fill: COLOR.mute });
  b += rect(40, 90, 258, 24, COLOR.fit, { r: 4 });
  b += t(169, 106, '윈도우 마우스 설정 — 스크롤 방향', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += rect(40, 120, 258, 24, COLOR.fit, { r: 4 });
  b += t(169, 136, '제조사 유틸 — 프로필·방향 옵션', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += t(169, 162, '터치패드 방향과 마우스 방향은 따로', { anchor: 'middle', size: 8.6, fill: COLOR.mute });
  b += t(169, 180, '1분이면 끝 — 재부팅 불필요', { anchor: 'middle', size: 8.8, weight: 600, fill: COLOR.fit });
  // 가끔
  b += rect(326, 40, 290, 150, COLOR.soft, { r: 8, stroke: COLOR.over });
  b += t(471, 60, '가끔 · 확 튐 · 한두 칸 역행 → 부품 갈래', { anchor: 'middle', size: 10, weight: 600, fill: COLOR.over });
  b += t(471, 80, '인코더(회전을 세는 부품)의 오염·산화', { anchor: 'middle', size: 8.8, fill: COLOR.mute });
  b += rect(342, 90, 258, 24, COLOR.over, { r: 4 });
  b += t(471, 106, '점점 잦아짐 — 접점 노화는 되돌아가지 않음', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += rect(342, 120, 258, 24, COLOR.over, { r: 4 });
  b += t(471, 136, '재부팅·드라이버 재설치로는 안 나음', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += t(471, 162, '격리 → 틈새 청소 → 휠 굴리기(임시) → AS·수리 vs 교체', { anchor: 'middle', size: 8.4, fill: COLOR.mute });
  b += t(471, 180, '다른 컴퓨터에서도 튀면 마우스 확정', { anchor: 'middle', size: 8.8, weight: 600, fill: COLOR.over });
  return figure(
    '휠 이상 — 항상이면 설정, 가끔이면 부품',
    W, 196, b,
    '방향이 항상 일정하게 반대라면 부품이 그렇게 고장 날 수 없어 마우스 설정이나 제조사 유틸의 방향 옵션을 보는 설정 갈래이고, 가끔 확 튀거나 한두 칸 역행하면 인코더 접점 노화라 재부팅으로 낫지 않고 점점 잦아지는 부품 갈래입니다.'
  );
}

/** laptop-charger-watt-pd — 공급 vs 소비 예산과 20V 단계 */
function chargerWattBudget() {
  const W = 640;
  let b = '';
  b += t(24, 24, '낮은 와트 충전기 — 공급과 소비의 산수, 그리고 20V 단계', { weight: 600, size: 12.5 });
  const scale = 2.6; // px per W
  const rows = [
    ['큰 충전기 100W', 100, COLOR.fit, '필요한 만큼만 꺼내 씀 — 안전'],
    ['정격 65W', 65, COLOR.fit, '기준'],
    ['조금 낮은 45W', 45, COLOR.over, '부하 60W 소비 → 배터리에서 15W 보충 (쓰는 중 방전)'],
    ['폰 충전기 20W', 20, COLOR.over, '20V 단계 없음 → 협상 결렬 → 거부하는 노트북 많음'],
  ];
  rows.forEach((r, i) => {
    const y = 44 + i * 30;
    b += t(24, y + 14, r[0], { size: 9, weight: 600, fill: COLOR.text });
    b += rect(130, y + 2, r[1] * scale, 18, r[2], { r: 3 });
    b += t(136 + r[1] * scale, y + 15, r[3], { size: 8.6, fill: COLOR.mute });
  });
  // 소비선
  b += rect(130 + 60 * scale, 40, 2, 124, COLOR.text);
  b += t(132 + 60 * scale, 176, '부하 시 소비 60W', { anchor: 'middle', size: 8.4, fill: COLOR.text });
  b += rect(24, 184, 592, 1, COLOR.line);
  b += t(24, 198, '케이블: 60W까지 기본 3A / 60W 초과는 5A(E-marker) 케이블 — 100W 충전기 + 3A 케이블 = 60W로 깎임', { size: 8.6, fill: COLOR.mute });
  return figure(
    '충전기 와트 — 공급과 소비의 예산',
    W, 206, b,
    '큰 충전기는 기기가 필요한 만큼만 꺼내 쓰므로 안전하고, 조금 낮은 충전기는 부하 때 소비가 공급을 넘어 배터리에서 모자란 몫을 꺼내 씁니다. 폰 충전기가 안 되는 이유는 와트보다 20V 단계가 없어 협상이 결렬되기 때문이고, 60W를 넘기려면 케이블도 5A 지원이어야 합니다.'
  );
}

/** pc-power-cut — 피해 후보는 부품이 아니라 데이터, 다시 켜는 순서 */
function powerCutLadder() {
  const W = 640;
  let b = '';
  b += t(24, 24, '정전으로 툭 꺼졌다 — 부품은 퇴근했을 뿐, 확인할 곳은 파일', { weight: 600, size: 12.5 });
  // 왼쪽: 피해 후보
  b += t(24, 50, '피해 후보', { size: 10, weight: 600, fill: COLOR.text });
  b += rect(24, 58, 276, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(34, 77, '부품 — 보호 설계, 한 번의 차단은 드문 피해', { size: 9, fill: COLOR.mute });
  b += rect(24, 94, 276, 30, COLOR.over, { r: 6 });
  b += t(34, 113, '데이터 — 저장 안 한 작업 · 쓰기 중이던 파일', { size: 9, weight: 600, fill: '#fff' });
  b += t(24, 142, '조심할 두 장면', { size: 10, weight: 600, fill: COLOR.text });
  b += rect(24, 150, 134, 40, COLOR.soft, { r: 6, stroke: COLOR.over });
  b += t(91, 166, 'HDD가 쓰던 중', { anchor: 'middle', size: 9, weight: 600, fill: COLOR.over });
  b += t(91, 181, '파일 열림 확인 → 딸깍 반복이면 백업', { anchor: 'middle', size: 7.8, fill: COLOR.mute });
  b += rect(166, 150, 134, 40, COLOR.soft, { r: 6, stroke: COLOR.over });
  b += t(233, 166, '윈도우 업데이트 중', { anchor: 'middle', size: 9, weight: 600, fill: COLOR.over });
  b += t(233, 181, '복구 절차 돌면 기다리기', { anchor: 'middle', size: 7.8, fill: COLOR.mute });
  // 오른쪽: 다시 켜는 순서
  b += t(324, 50, '다시 켜는 순서', { size: 10, weight: 600, fill: COLOR.text });
  const steps = [
    ['① 전기부터', '차단기 · 멀티탭 · 복전 직후 깜빡이면 몇 분 대기'],
    ['② 그냥 켠다', '특별한 의식 불필요'],
    ['③ 디스크 점검이 돌면 기다린다', '강제 종료 뒤 정상 동작 — 중간에 끄지 않기'],
    ['④ 작업 파일을 열어 본다', '자동 저장본 제안 — 온전하면 상황 종료'],
  ];
  steps.forEach((r, i) => {
    const y = 58 + i * 34;
    b += rect(324, y, 292, 28, i === 2 ? COLOR.fit : COLOR.soft, { r: 5, stroke: COLOR.line });
    b += t(334, y + 12, r[0], { size: 9, weight: 600, fill: i === 2 ? '#fff' : COLOR.text });
    b += t(334, y + 24, r[1], { size: 7.8, fill: i === 2 ? '#fff' : COLOR.mute });
  });
  b += t(324, 204, '반복되면 환경 문제 — UPS·전기 점검의 시점', { size: 8.8, fill: COLOR.mute });
  return figure(
    '정전 뒤 — 피해 후보와 다시 켜는 순서',
    W, 212, b,
    '한 번의 강제 차단으로 부품이 상하는 일은 드물고 피해 후보는 저장 중이던 데이터입니다. HDD가 쓰던 중이거나 윈도우 업데이트 중이었다면 확인이 필요하고, 다시 켤 때는 전기 상태 확인 뒤 그냥 켜고, 디스크 점검이 돌면 기다렸다가 작업 파일을 열어 보는 순서입니다.'
  );
}

/** router-reboot — 달력이 아니라 증상, 재발이면 원인 사다리 */
function routerRebootRule() {
  const W = 640;
  let b = '';
  b += t(24, 24, '공유기 재부팅 — 달력이 아니라 증상이 기준', { weight: 600, size: 12.5 });
  // 왼쪽: 쌓이는 것 → 재부팅 = 청소
  b += t(24, 50, '몇 달씩 안 끄는 작은 컴퓨터에 쌓이는 것', { size: 9.6, weight: 600, fill: COLOR.text });
  ['연결 기록', '어질러진 메모리', '넘어간 오류 잔여물'].forEach((x, i) => {
    b += rect(24 + i * 92, 58, 86, 24, COLOR.soft, { r: 5, stroke: COLOR.line });
    b += t(67 + i * 92, 74, x, { anchor: 'middle', size: 8.6, fill: COLOR.text });
  });
  b += t(24, 102, '쌓이는 속도는 제품·펌웨어마다 큰 편차 → "모두 매달"은 성립하지 않음', { size: 8.6, fill: COLOR.mute });
  // 판정 두 갈래
  b += rect(24, 112, 134, 74, COLOR.soft, { r: 6, stroke: COLOR.fit });
  b += t(91, 130, '증상 없음', { anchor: 'middle', size: 9.4, weight: 600, fill: COLOR.fit });
  b += t(91, 148, '재부팅 숙제 없음', { anchor: 'middle', size: 8.6, fill: COLOR.text });
  b += t(91, 164, '멀쩡한 기기 껐다 켜서', { anchor: 'middle', size: 7.8, fill: COLOR.mute });
  b += t(91, 176, '얻는 건 거의 없음', { anchor: 'middle', size: 7.8, fill: COLOR.mute });
  b += rect(166, 112, 134, 74, COLOR.fit, { r: 6 });
  b += t(233, 130, '쓰다 보면 느려짐', { anchor: 'middle', size: 9.4, weight: 600, fill: '#fff' });
  b += t(233, 148, '→ 재부팅이 처방', { anchor: 'middle', size: 8.6, fill: '#fff' });
  b += t(233, 164, '자동 재부팅 스케줄로', { anchor: 'middle', size: 7.8, fill: '#fff' });
  b += t(233, 176, '손을 떼기 (안 쓰는 시간대)', { anchor: 'middle', size: 7.8, fill: '#fff' });
  // 오른쪽: 재발 사다리
  b += t(324, 50, '약발이 짧아지면 — 원인은 따로', { size: 9.6, weight: 600, fill: COLOR.over });
  const steps = [['① 펌웨어', '노화 증상의 상당수는 이미 고쳐진 결함'], ['② 발열', '장식장·장비 위 — 트인 자리로'], ['③ 기기 수', '스마트홈 수십 대면 급이 부하를 못 받음'], ['④ 노후', '연식이 아니라 신호로 교체 판단']];
  steps.forEach((r, i) => {
    const y = 58 + i * 32;
    b += rect(324, y, 292, 26, i === 3 ? COLOR.over : COLOR.soft, { r: 5, stroke: COLOR.line });
    b += t(334, y + 11, r[0], { size: 9, weight: 600, fill: i === 3 ? '#fff' : COLOR.text });
    b += t(334, y + 22, r[1], { size: 7.8, fill: i === 3 ? '#fff' : COLOR.mute });
  });
  b += t(324, 200, '재부팅 ≠ 초기화 — 리셋 구멍은 설정을 날림', { size: 8.8, weight: 600, fill: COLOR.over });
  return figure(
    '공유기 재부팅 — 증상 기준과 재발 사다리',
    W, 208, b,
    '오래 켜둔 공유기에는 연결 기록과 메모리 잔여물이 쌓이지만 속도는 제품마다 달라, 증상이 없으면 재부팅 숙제가 없고 쓰다 보면 느려지는 집은 자동 재부팅으로 손을 뗍니다. 약발이 짧아지면 펌웨어, 발열, 기기 수, 노후 순으로 원인을 따로 봅니다.'
  );
}

/** pc-case-open — 설계된 기류 길 vs 옆판 개방, 5분 진단 */
function casePanelProbe() {
  const W = 640;
  let b = '';
  b += t(24, 24, '옆판 열기 — 결과가 아니라 정보가 값어치', { weight: 600, size: 12.5 });
  // 닫힌 케이스: 설계된 길
  b += t(24, 50, '닫힌 케이스 — 설계된 기류 길', { size: 9.6, weight: 600, fill: COLOR.fit });
  b += rect(24, 58, 276, 70, COLOR.soft, { r: 6, stroke: COLOR.fit });
  b += t(40, 80, '앞 흡기(필터)', { size: 8.6, fill: COLOR.text });
  b += rect(112, 72, 60, 12, COLOR.fit, { r: 3 });
  b += t(142, 81, '→', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += t(180, 80, '부품들 지나', { size: 8.6, fill: COLOR.text });
  b += rect(236, 72, 52, 12, COLOR.fit, { r: 3 });
  b += t(262, 81, '뒤 배기', { anchor: 'middle', size: 8, weight: 600, fill: '#fff' });
  b += t(40, 104, '전원부·M.2 방열판 주변도 지나가는 바람에 식음', { size: 8.4, fill: COLOR.mute });
  b += t(40, 118, '소음 한 겹 차단 · 먼지는 필터 경유 · 사고 확률 ≈ 0', { size: 8.4, fill: COLOR.mute });
  // 열린 케이스
  b += t(324, 50, '옆판 개방 — 길이 무너짐', { size: 9.6, weight: 600, fill: COLOR.over });
  b += rect(324, 58, 292, 70, COLOR.soft, { r: 6, stroke: COLOR.over });
  b += t(340, 80, '큰 발열원(GPU·CPU)은 옆으로 바로 빠져 시원해질 수 있음', { size: 8.4, fill: COLOR.text });
  b += t(340, 96, '경로에 기대던 자리는 바람이 약해져 오히려 오를 수 있음', { size: 8.4, fill: COLOR.over });
  b += t(340, 118, '대가: 먼지 필터 우회 · 소음 그대로 · 액체·이물 사고의 문', { size: 8.4, fill: COLOR.mute });
  // 5분 진단
  b += t(24, 152, '5분 진단 — 부하 건 채로 옆판을 열어 본다', { size: 10, weight: 600, fill: COLOR.text });
  b += rect(24, 160, 290, 40, COLOR.fit, { r: 6 });
  b += t(169, 176, '온도가 뚝 떨어짐 → 기류 문제 확정', { anchor: 'middle', size: 9.2, weight: 600, fill: '#fff' });
  b += t(169, 192, '답은 열어두기가 아니라 팬 방향·청소·흡배기 보강', { anchor: 'middle', size: 8.2, fill: '#fff' });
  b += rect(326, 160, 290, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(471, 176, '별 차이 없음 → 기류는 무죄', { anchor: 'middle', size: 9.2, weight: 600, fill: COLOR.text });
  b += t(471, 192, '먼지·서멀·팬 커브 등 다른 갈래로', { anchor: 'middle', size: 8.2, fill: COLOR.mute });
  return figure(
    '옆판 열기 — 기류 길과 5분 진단',
    W, 212, b,
    '닫힌 케이스는 앞 흡기에서 뒤 배기로 이어지는 설계된 기류 길로 부품을 식히고, 옆판을 열면 큰 발열원은 시원해질 수 있어도 그 길에 기대던 자리는 오를 수 있습니다. 부하를 건 채 열어 온도가 뚝 떨어지면 기류 문제가 확정이고 답은 기류 고치기, 차이가 없으면 기류는 무죄입니다.'
  );
}

/** gpu-one-fan-dead — 팬 하나만 멈춤: 설계·베어링·모터 세 갈래 */
function oneFanTriage() {
  const W = 640;
  let b = '';
  b += t(24, 24, '팬 세 개 중 하나만 서 있다 — 쉬는 건지 죽은 건지는 부하가 가름', { weight: 600, size: 12.5 });
  // 카드 그림
  b += rect(24, 40, 276, 52, COLOR.soft, { r: 8, stroke: COLOR.line });
  [[70, COLOR.fit, '돎'], [162, COLOR.over, '멈춤'], [254, COLOR.fit, '돎']].forEach(([cx, c, l]) => {
    b += `<circle cx="${cx}" cy="66" r="19" fill="${c}"/>`;
    b += `<circle cx="${cx}" cy="66" r="6" fill="${COLOR.soft}"/>`;
    b += t(cx, 104, l, { anchor: 'middle', size: 8.6, weight: 600, fill: c });
  });
  b += t(24, 126, '① 부하 걸기 — 온도가 오를 때 셋 다 도는가', { size: 9.6, weight: 600, fill: COLOR.text });
  b += rect(24, 134, 134, 26, COLOR.fit, { r: 5 });
  b += t(91, 151, '셋 다 돈다 → 설계(쉬던 것)', { anchor: 'middle', size: 8.4, weight: 600, fill: '#fff' });
  b += rect(166, 134, 134, 26, COLOR.over, { r: 5 });
  b += t(233, 151, '끝내 침묵 → ②로', { anchor: 'middle', size: 8.4, weight: 600, fill: '#fff' });
  b += t(24, 180, '전원·콘센트 분리 후에만 손가락 판정 — 도는 팬에 손 금지', { size: 8.4, fill: COLOR.mute });
  // 오른쳑 ② 손가락 판정
  b += t(324, 50, '② 손가락 판정 — 멈춘 팬을 살짝 튕겨 본다', { size: 9.6, weight: 600, fill: COLOR.text });
  b += rect(324, 58, 292, 44, COLOR.soft, { r: 6, stroke: COLOR.over });
  b += t(334, 76, '뻑뻑 · 금방 멈춤 · 걸림 · 갈리는 소리', { size: 9, weight: 600, fill: COLOR.over });
  b += t(334, 93, '베어링 노화 — 점점 나빠지는 방향, 청소로 돌아오면 먼지', { size: 8.2, fill: COLOR.mute });
  b += rect(324, 110, 292, 44, COLOR.soft, { r: 6, stroke: COLOR.over });
  b += t(334, 128, '가볍게 잘 도는데 부하에서는 안 돌았다', { size: 9, weight: 600, fill: COLOR.over });
  b += t(334, 145, '모터·배선 — 한 묶음 통째면 커넥터, 하나만이면 모터', { size: 8.2, fill: COLOR.mute });
  b += t(324, 174, '어느 갈래든 보증 AS 먼저 → 팬 교체 vs 카드 교체 저울', { size: 8.6, weight: 600, fill: COLOR.text });
  b += t(324, 190, '하나 죽은 채 쓰면 평형 온도가 오름 — 온도를 보며 당분간만', { size: 8.2, fill: COLOR.mute });
  return figure(
    '팬 하나만 멈춤 — 부하와 손가락으로 가르기',
    W, 200, b,
    '팬 하나만 서 있어도 부하에서 셋 다 돌면 저부하에 쉬는 설계이고, 끝내 침묵하면 전원을 끄고 손끝으로 튕겨 뻑뻑하면 베어링 노화, 가볍게 도는데 안 돌았다면 모터나 배선입니다. 어느 갈래든 보증 AS가 먼저이고 팬 교체와 카드 교체를 저울질합니다.'
  );
}

/** psu-lifespan — 연식이 아니라 신호, 보증은 배팅, 자연 교체 시점 */
function psuSignalClock() {
  const W = 640;
  let b = '';
  b += t(24, 24, '파워 수명 — 연식이 아니라 신호로 판단', { weight: 600, size: 12.5 });
  // 왼쪽: 늙는 경로 + 보증
  b += t(24, 50, '어떻게 늙나', { size: 9.6, weight: 600, fill: COLOR.text });
  b += rect(24, 58, 276, 44, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(34, 76, '커패시터 열화 — 열 × 시간', { size: 9, weight: 600, fill: COLOR.text });
  b += t(34, 92, '꽉 채운 부하·통풍 나쁜 케이스가 빨리 늙게 함', { size: 8.2, fill: COLOR.mute });
  b += t(24, 124, '미리 가늠하는 지표', { size: 9.6, weight: 600, fill: COLOR.text });
  b += rect(24, 132, 276, 44, COLOR.fit, { r: 6 });
  b += t(34, 150, '보증 기간 = 제조사가 거는 수명 배팅', { size: 9, weight: 600, fill: '#fff' });
  b += t(34, 166, '같은 용량, 보증 3년과 10년은 다른 물건 — 단 보장은 아님', { size: 8.2, fill: '#fff' });
  b += t(24, 196, '멀쩡하면 그대로 — 업그레이드·상시 가동 전환이 자연스러운 교체 시점', { size: 8.4, fill: COLOR.mute });
  // 오른쪽: 신호 4
  b += t(324, 50, '진짜 교체 신호 — 연식과 무관', { size: 9.6, weight: 600, fill: COLOR.over });
  const sig = [
    ['① 간헐적으로 안 켜짐', '몇 번 눌러야 · 어떤 날만'],
    ['② 부하 중 꺼짐·재부팅', '파워는 용의자 중 하나 — 꺼진 모양으로 갈래'],
    ['③ 이상음·탄내', '즉시 사용 중단 — 코일노이즈는 신호 아님'],
    ['④ 팬 갈리는 소리', '청소로 안 되면 신호 — 안 도는 건 기능 먼저'],
  ];
  sig.forEach((r, i) => {
    const y = 58 + i * 34;
    b += rect(324, y, 292, 28, i === 2 ? COLOR.over : COLOR.soft, { r: 5, stroke: COLOR.line });
    b += t(334, y + 12, r[0], { size: 9, weight: 600, fill: i === 2 ? '#fff' : COLOR.text });
    b += t(334, y + 24, r[1], { size: 7.8, fill: i === 2 ? '#fff' : COLOR.mute });
  });
  return figure(
    '파워 수명 — 신호 넷과 보증 배팅',
    W, 206, b,
    '파워는 커패시터가 열과 시간에 열화되며 늙고, 보증 기간이 제조사가 거는 수명 배팅이라 미리 가늠하는 지표가 됩니다. 교체는 연식이 아니라 간헐적 안 켜짐, 부하 중 꺼짐, 이상음과 탄내, 팬 갈리는 소리라는 신호로 판단하고, 멀쩡하면 업그레이드나 상시 가동 전환 때가 자연스러운 교체 시점입니다.'
  );
}

/** fan-rgb-one-dead — 모터 선과 LED 선은 다른 선, 하나/전부/색만 갈래 */
function fanLedTwoWires() {
  const W = 640;
  let b = '';
  b += t(24, 24, 'RGB 팬 — 날개를 돌리는 선과 불을 켜는 선은 따로 간다', { weight: 600, size: 12.5 });
  // 팬 + 두 선
  b += `<circle cx="70" cy="86" r="30" fill="${COLOR.soft}" stroke="${COLOR.line}"/>`;
  b += `<circle cx="70" cy="86" r="9" fill="${COLOR.text}"/>`;
  b += rect(100, 70, 120, 6, COLOR.fit, { r: 3 });
  b += t(226, 76, '모터 선 → 팬 헤더 (돈다/안 돈다)', { size: 8.8, weight: 600, fill: COLOR.fit });
  b += rect(100, 98, 120, 6, COLOR.over, { r: 3 });
  b += t(226, 104, 'LED 선 → RGB 허브·헤더 (켜진다/안 켜진다)', { size: 8.8, weight: 600, fill: COLOR.over });
  b += t(24, 134, '팬이 돌아도 불은 꺼질 수 있고, 불이 꺼져도 팬은 멀쩡 — 모터는 잊고 LED 선만 따라간다', { size: 8.6, fill: COLOR.mute });
  // 갈래 3
  const cols = [
    ['하나만 꺼짐', '그 팬 커넥터 → 허브 포트 → 자리 맞바꾸기', '팬을 따라가면 LED 불량(교체 사유)', COLOR.over],
    ['전부 꺼짐', '허브 별도 전원 → 보드 헤더 → 제어 모드', '팬 하나하나 볼 이유 없음', COLOR.text],
    ['색만 다름·깜빡', '접촉 → 체인 순서 → 채널·프로필', '버튼 제어와 소프트웨어 동시 켜짐 확인', COLOR.text],
  ];
  cols.forEach((c, i) => {
    const x = 24 + i * 198;
    b += rect(x, 146, 190, 50, COLOR.soft, { r: 6, stroke: COLOR.line });
    b += t(x + 95, 162, c[0], { anchor: 'middle', size: 9.2, weight: 600, fill: c[3] });
    b += t(x + 95, 177, c[1], { anchor: 'middle', size: 7.8, fill: COLOR.text });
    b += t(x + 95, 190, c[2], { anchor: 'middle', size: 7.6, fill: COLOR.mute });
  });
  b += t(24, 214, '꽂기 전: 핀 3개·5V 와 핀 4개·12V 는 다른 규격 — 섞어 꽂으면 LED 손상 가능', { size: 8.8, weight: 600, fill: COLOR.over });
  return figure(
    'RGB 팬 — 두 가닥 선과 세 갈래',
    W, 224, b,
    'RGB 팬은 날개를 돌리는 모터 선과 불을 켜는 LED 선이 따로라 팬이 돌아도 불은 꺼질 수 있습니다. 하나만 꺼지면 커넥터와 허브 포트, 자리 맞바꾸기로 팬 불량을 가르고, 전부 꺼지면 허브 전원과 제어 모드, 색만 다르면 데이터 접촉과 채널을 봅니다. 5V 3핀과 12V 4핀은 섞어 꽂지 않습니다.'
  );
}

/** pc-dust-cleaning — 신호 셋 → 순서·안전 수칙 → 배치 */
function dustSignalThree() {
  const W = 640;
  let b = '';
  b += t(24, 24, '먼지 청소 — 달력이 아니라 신호 셋', { weight: 600, size: 12.5 });
  // 메커니즘
  b += rect(24, 36, 592, 22, COLOR.soft, { r: 5, stroke: COLOR.line });
  b += t(320, 51, '먼지가 방열핀·필터를 막음 → 같은 열의 배출 효율 ↓ → 컴퓨터는 팬을 더 돌려 메꿈 → 소음·온도로 신호', { anchor: 'middle', size: 8.6, fill: COLOR.text });
  // 신호 3
  const sig = [['① 같은 작업인데 시끄러움', '제일 먼저 오는 신호'], ['② 같은 부하인데 온도 추세 ↑', '추세 변화 1순위 용의자'], ['③ 필터·통풍구에 먼지가 보임', '열어 볼 것도 없는 신호']];
  sig.forEach((r, i) => {
    const x = 24 + i * 198;
    b += rect(x, 68, 190, 40, COLOR.over, { r: 6 });
    b += t(x + 95, 85, r[0], { anchor: 'middle', size: 8.8, weight: 600, fill: '#fff' });
    b += t(x + 95, 100, r[1], { anchor: 'middle', size: 7.8, fill: '#fff' });
  });
  b += t(24, 124, '셋 다 없으면 안 열어도 됨 — 냄새가 신호면 순서가 다름(전원 차단 먼저)', { size: 8.4, fill: COLOR.mute });
  // 순서·안전
  b += t(24, 146, '청소 순서와 안전 수칙', { size: 9.6, weight: 600, fill: COLOR.text });
  const steps = ['전원·케이블 분리', '필터부터', '바람으로 바깥 방향', '팬은 잡아 두고', '진공 직접 흡입·물 ✗'];
  steps.forEach((x, i) => {
    const px = 24 + i * 119;
    b += rect(px, 154, 112, 26, i === 4 ? COLOR.soft : COLOR.fit, { r: 5, stroke: COLOR.line });
    b += t(px + 56, 171, x, { anchor: 'middle', size: 8.2, weight: 600, fill: i === 4 ? COLOR.over : '#fff' });
  });
  b += t(24, 200, '덜 쌓이게: 바닥에서 올리고, 흡기를 약간 우세하게 잡아 필터 쪽으로만 들어오게 — 배치가 절반', { size: 8.4, fill: COLOR.mute });
  return figure(
    '먼지 청소 — 신호 셋과 순서',
    W, 210, b,
    '먼지는 열의 통로를 막아 컴퓨터가 팬을 더 돌리게 만들므로 청소 시점은 달력이 아니라 같은 작업인데 시끄러워짐, 온도 추세 상승, 필터에 보이는 먼지라는 신호 셋으로 판단합니다. 순서는 전원 분리, 필터, 바람으로 바깥 방향, 팬은 잡아 두기이며 진공 직접 흡입과 물은 피합니다.'
  );
}

/** pc-moving-day — 급소 하나(매달린 카드)와 포장·도착 순서 */
function movingWeakSpot() {
  const W = 640;
  let b = '';
  b += t(24, 24, '이사 운송 — 급소는 하나, 슬롯에 매달린 무거운 그래픽카드', { weight: 600, size: 12.5 });
  // 왼쪽: 본체 단면 — 매달린 카드
  b += rect(24, 40, 276, 118, COLOR.soft, { r: 8, stroke: COLOR.line });
  b += t(40, 58, '세워 실으면', { size: 8.8, weight: 600, fill: COLOR.text });
  b += rect(40, 66, 8, 70, COLOR.text, { r: 1 });
  b += rect(48, 92, 120, 9, COLOR.over, { r: 2 });
  b += t(172, 100, '← 가로로 매달림 → 덜컹임이 슬롯에', { size: 7.8, fill: COLOR.over });
  b += rect(52, 101, 30, 6, COLOR.accent, { r: 1 });
  b += t(40, 150, '램·SSD·보드는 나사로 고정 — 운송에 둔감', { size: 8.2, fill: COLOR.mute });
  b += rect(184, 110, 104, 40, COLOR.fit, { r: 6 });
  b += t(236, 126, '분리가 정석', { anchor: 'middle', size: 9, weight: 600, fill: '#fff' });
  b += t(236, 141, '차선: 아래를 받쳐 매달림 제거', { anchor: 'middle', size: 7.4, fill: '#fff' });
  // 오른쪽: 순서
  b += t(324, 50, '포장 → 도착 순서', { size: 9.6, weight: 600, fill: COLOR.text });
  const steps = [
    ['① 선부터 사진', '재연결이 기억력 싸움 → 사진 대조'],
    ['② 원박스 또는 꽉 찬 완충', '안에서 놀지 않게 — 밑면·모서리'],
    ['③ 눕히면 메인보드 쪽이 바닥', '부품이 매달리지 않고 얹히는 자세'],
    ['④ 차에서는 좌석에, 위에 짐 없이', '트렁크 바닥보다 완충되는 자리'],
    ['⑤ 도착 후 꽂힘 확인 → 부팅', '이사 직후 증상 대부분은 덜 꽂힘'],
  ];
  steps.forEach((r, i) => {
    const y = 58 + i * 28;
    b += rect(324, y, 292, 24, i === 4 ? COLOR.fit : COLOR.soft, { r: 5, stroke: COLOR.line });
    b += t(332, y + 10, r[0], { size: 8.6, weight: 600, fill: i === 4 ? '#fff' : COLOR.text });
    b += t(332, y + 20, r[1], { size: 7.4, fill: i === 4 ? '#fff' : COLOR.mute });
  });
  b += t(24, 184, '겨울: 찬 차에서 실내로 들어온 직후 바로 켜지 않기(결로) · 택배는 분리가 필수 쪽, 무거운 공랭 쿨러도 고려', { size: 8.2, fill: COLOR.mute });
  return figure(
    '이사 운송 — 급소 하나와 순서',
    W, 200, b,
    '운송에서 진짜 취약한 곳은 슬롯에 가로로 매달린 무거운 그래픽카드 하나라 분리가 정석이고 차선은 아래를 받쳐 매달림을 없애는 것입니다. 포장은 선 사진, 원박스나 꽉 찬 완충, 눕히면 메인보드 쪽이 바닥, 차에서는 좌석 순이고 도착 후에는 꽂힘 확인 뒤 부팅합니다.'
  );
}

/** thermal-paste-overflow — 양이 아니라 자리, 온도로 확인 */
function pasteWhereMatters() {
  const W = 640;
  let b = '';
  b += t(24, 24, '서멀 삐져나옴 — 양이 아니라 "어디에 묻었나"', { weight: 600, size: 12.5 });
  // 단면: 쿨러 바닥 / 서멀 / CPU 뚜껑 / 소켓
  b += rect(60, 48, 200, 22, COLOR.text, { r: 3 });
  b += t(160, 63, '쿨러 바닥', { anchor: 'middle', size: 8.6, weight: 600, fill: '#fff' });
  b += rect(72, 70, 176, 6, COLOR.fit);
  b += rect(52, 70, 20, 6, COLOR.over, { r: 2 });
  b += rect(248, 70, 20, 6, COLOR.over, { r: 2 });
  b += rect(80, 76, 160, 20, COLOR.soft, { r: 3, stroke: COLOR.line });
  b += t(160, 90, 'CPU 뚜껑', { anchor: 'middle', size: 8.6, fill: COLOR.text });
  b += rect(40, 96, 240, 14, COLOR.soft, { r: 2, stroke: COLOR.line });
  b += t(160, 106, '소켓 · 핀', { anchor: 'middle', size: 7.8, fill: COLOR.mute });
  b += t(24, 128, '압력이 서멀을 얇게 펴고 남는 몫을 옆으로 밀어냄 — 삐져나온 건 "밀려난 몫"', { size: 8.4, fill: COLOR.mute });
  b += t(24, 144, '흔히 쓰는 서멀은 전기가 통하지 않음 (액체금속·전도성 제품은 예외)', { size: 8.4, fill: COLOR.mute });
  // 자리별 판정
  const rows = [
    ['뚜껑 옆면 · 바닥 가장자리', '무해 — 그대로 두거나 미관상 닦기', COLOR.fit],
    ['보드 표면 한두 방울', '보통 서멀이면 무해 — 먼지 붙기 전에 닦기', COLOR.fit],
    ['소켓 안 · 핀 사이 · 슬롯 접점', '접촉 방해 가능 — 핀은 손대지 않기, 점검 쪽', COLOR.over],
  ];
  rows.forEach((r, i) => {
    const y = 48 + i * 36;
    b += rect(324, y, 292, 30, COLOR.soft, { r: 5, stroke: r[2] });
    b += t(334, y + 12, r[0], { size: 8.8, weight: 600, fill: r[2] });
    b += t(334, y + 24, r[1], { size: 7.8, fill: COLOR.mute });
  });
  b += rect(324, 160, 292, 28, COLOR.fit, { r: 5 });
  b += t(470, 172, '다시 발라야 하나 → 온도가 평형이면 아니오', { anchor: 'middle', size: 8.8, weight: 600, fill: '#fff' });
  b += t(470, 184, '쿨러를 뗐다 다시 달 때만 새로 바름', { anchor: 'middle', size: 7.6, fill: '#fff' });
  b += t(24, 184, '닦기: 전원·콘센트 분리 → 알코올 + 면봉 → 굳은 건 긁지 않기', { size: 8.4, weight: 600, fill: COLOR.text });
  return figure(
    '서멀 삐져나옴 — 자리별 판정',
    W, 198, b,
    '쿨러 압력이 서멀을 얇게 펴고 남는 몫을 옆으로 밀어내므로 삐져나온 양은 온도에 거의 영향이 없고, 흔히 쓰는 서멀은 전기가 통하지 않습니다. 뚜껑 옆면과 보드 표면은 무해하고 소켓 핀과 슬롯 접점만 조심하며, 다시 바를지는 온도가 평형에 오르는지로 정합니다.'
  );
}

/** cooler-screw-torque — 끝까지 vs 힘껏, 증상으로 판정 */
function screwStopVsForce() {
  const W = 640;
  let b = '';
  b += t(24, 24, '쿨러 나사 — "끝까지"는 설계 압력, "힘껏"이 문제', { weight: 600, size: 12.5 });
  // 왼쪽: 나사 두 상태
  b += rect(24, 40, 290, 60, COLOR.soft, { r: 6, stroke: COLOR.fit });
  b += t(40, 58, '끝까지 — 더 돌아가지 않는 지점에서 멈춤', { size: 9, weight: 600, fill: COLOR.fit });
  b += t(40, 74, '스프링·멈춤 턱이 설계 압력을 잡아 줌', { size: 8.2, fill: COLOR.mute });
  b += t(40, 90, '보드가 살짝 휘어 보여도 백플레이트가 받치는 범위', { size: 8.2, fill: COLOR.mute });
  b += rect(24, 108, 290, 60, COLOR.soft, { r: 6, stroke: COLOR.over });
  b += t(40, 126, '힘껏 — 멈춘 뒤 드라이버에 힘을 더 줌', { size: 9, weight: 600, fill: COLOR.over });
  b += t(40, 142, '보드 휨 → 소켓·슬롯 접촉이 흔들림', { size: 8.2, fill: COLOR.mute });
  b += t(40, 158, '한쪽만 먼저 끝까지 → 비대칭 압력', { size: 8.2, fill: COLOR.mute });
  b += t(24, 186, '순서: 대각선으로 조금씩 번갈아 → 네 귀퉁이 모두 멈추는 지점 → 흔들어 유격 확인', { size: 8.4, weight: 600, fill: COLOR.text });
  // 오른쪽: 증상 판정
  b += t(334, 50, '판정은 보드 모양이 아니라 증상', { size: 9.6, weight: 600, fill: COLOR.text });
  const rows = [
    ['부팅·온도·인식 전부 정상', '흔한 모습 — 손볼 것 없음', COLOR.fit],
    ['램 인식 들쭉날쭉 · 부팅 불안정', '과조임 — 네 나사 같은 양씩 조금 풀기', COLOR.over],
    ['온도 높음 · 쿨러 흔들면 유격', '덜 조임·비대칭 — 다시 장착', COLOR.over],
  ];
  rows.forEach((r, i) => {
    const y = 58 + i * 40;
    b += rect(334, y, 282, 34, COLOR.soft, { r: 5, stroke: r[2] });
    b += t(344, y + 14, r[0], { size: 8.8, weight: 600, fill: r[2] });
    b += t(344, y + 27, r[1], { size: 7.8, fill: COLOR.mute });
  });
  b += t(334, 186, '뗐다 다시 달면 서멀은 새로 — 전원·콘센트 분리 후', { size: 8.2, fill: COLOR.mute });
  return figure(
    '쿨러 나사 — 끝까지와 힘껏',
    W, 198, b,
    '쿨러 고정 나사는 더 돌아가지 않는 지점이 설계 압력이라 거기서 멈추면 되고 그 뒤에 힘을 더 주는 것이 보드 휨과 접촉 불량을 부릅니다. 대각선으로 조금씩 번갈아 조이고, 판정은 보드 모양이 아니라 램 인식과 부팅이 흔들리는지, 온도가 오르는지로 합니다.'
  );
}

function fanDirectionCheck() {
  const W = 640;
  let b = '';
  b += t(24, 24, '팬 방향 확인 — 단서 셋, 그다음이 흐름', { weight: 600, size: 12.5 });
  // 왼쪽: 팬 단면 모식도 (프레임 + 살 + 바람 화살표)
  b += rect(24, 44, 150, 150, COLOR.soft, { r: 10, stroke: COLOR.line });
  b += '<circle cx="99" cy="119" r="58" fill="none" stroke="' + COLOR.line + '" stroke-width="1.2"/>';
  b += '<circle cx="99" cy="119" r="14" fill="' + COLOR.line + '"/>';
  b += '<path d="M99 105 L99 62 M99 133 L99 176 M85 119 L42 119 M113 119 L156 119" stroke="' + COLOR.mute + '" stroke-width="2"/>';
  b += t(99, 48, '뒷면(살이 있는 면)', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
  b += '<path d="M186 100 L226 100 M216 92 L226 100 L216 108" fill="none" stroke="' + COLOR.fit + '" stroke-width="2.2"/>';
  b += t(206, 124, '바람', { size: 8.4, weight: 600, fill: COLOR.fit, anchor: 'middle' });
  b += t(206, 136, '나가는 쪽', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
  // 가운데: 단서 셋
  b += t(250, 56, '단서 셋', { size: 9.6, weight: 600, fill: COLOR.text });
  const clues = [
    ['① 프레임 옆면 화살표', '하나는 회전, 하나는 바람 방향'],
    ['② 살(지지대)이 있는 면', '= 바람이 나가는 면 · 날개 오목면 방향'],
    ['③ 켜고 티슈 대보기', '가장 확실 — 도는 날개에 손 금지'],
  ];
  clues.forEach((c, i) => {
    const y = 66 + i * 42;
    b += rect(250, y, 176, 36, COLOR.soft, { r: 5, stroke: COLOR.line });
    b += t(258, y + 14, c[0], { size: 8.6, weight: 600, fill: COLOR.text });
    b += t(258, y + 27, c[1], { size: 7.4, fill: COLOR.mute });
  });
  // 오른쪽: 케이스 흐름
  b += t(446, 56, '흐름 — 앞·아래 흡기, 뒤·위 배기', { size: 9.6, weight: 600, fill: COLOR.text });
  b += rect(446, 68, 170, 110, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += '<path d="M452 123 L492 123 M484 116 L492 123 L484 130" fill="none" stroke="' + COLOR.fit + '" stroke-width="2"/>';
  b += t(472, 108, '앞 흡기', { size: 7.6, fill: COLOR.fit, anchor: 'middle' });
  b += '<path d="M570 123 L610 123 M602 116 L610 123 L602 130" fill="none" stroke="' + COLOR.fit + '" stroke-width="2"/>';
  b += t(590, 108, '뒤 배기', { size: 7.6, fill: COLOR.fit, anchor: 'middle' });
  b += '<path d="M531 100 L531 76 M524 84 L531 76 L538 84" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.6"/>';
  b += t(531, 150, '뒤 팬이 안쪽을 향하면', { size: 7.6, weight: 600, fill: COLOR.over, anchor: 'middle' });
  b += t(531, 163, '더운 공기가 안에서 맴돎 → 방향부터', { size: 7.2, fill: COLOR.over, anchor: 'middle' });
  b += t(24, 212, '순서: 먼지 청소 → 팬 방향 점검 → 그다음이 추가 구매 (공짜인 둘이 먼저)', { size: 8.4, weight: 600, fill: COLOR.text });
  return figure(
    '케이스 팬 방향 확인',
    W, 224,
    b,
    '팬 방향은 프레임 옆면 화살표, 살이 있는 면이 바람 나가는 쪽이라는 구조, 켜고 티슈를 대보는 확인 세 단서로 가립니다. 앞·아래에서 들어와 뒤·위로 나가는 흐름이 기본이고, 거꾸로 달린 팬 하나가 더운 공기를 안에서 맴돌게 하니 추가 구매보다 방향 점검이 먼저입니다.'
  );
}

function psuCheckOrder() {
  const W = 640;
  let b = '';
  b += t(24, 24, '그래픽카드 파워 — 확인 셋, 순서대로 (W는 마지막)', { weight: 600, size: 12.5 });
  const gates = [
    ['① 커넥터', '12V-2x6(12VHPWR) 단자가 파워에 있나', '없으면 동봉 어댑터 + 8핀 2~4개 필요 · 차선', COLOR.over],
    ['② 규격', 'ATX 3.1(최소 3.0) 표기', '순간 부하 설계 — 옛 파워는 게임 중 꺼짐', COLOR.accent],
    ['③ 용량', '(카드 TDP + CPU + 80W) × 1.3', '최대 부하가 80% 아래 — 효율·소음 여유', COLOR.fit],
  ];
  gates.forEach((g, i) => {
    const x = 24 + i * 204;
    b += rect(x, 44, 188, 92, COLOR.soft, { r: 6, stroke: g[3] });
    b += t(x + 12, 64, g[0], { size: 11, weight: 700, fill: g[3] });
    b += t(x + 12, 84, g[1], { size: 8.4, weight: 600, fill: COLOR.text });
    b += t(x + 12, 102, g[2], { size: 7.6, fill: COLOR.mute });
    if (i < 2) b += '<path d="M' + (x + 190) + ' 90 L' + (x + 202) + ' 90 M' + (x + 197) + ' 85 L' + (x + 202) + ' 90 L' + (x + 197) + ' 95" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.6"/>';
  });
  b += t(24, 124, '', { size: 7 });
  // 아래: 부하 구간 띠
  b += t(24, 162, '파워 용량 대비 부하', { size: 9, weight: 600, fill: COLOR.text });
  b += rect(150, 150, 466, 18, COLOR.soft, { r: 4, stroke: COLOR.line });
  b += rect(150 + 466 * 0.35, 150, 466 * 0.45, 18, COLOR.fit, { r: 0 });
  b += t(150 + 466 * 0.575, 163, '절반 안팎이 효율 정점 · 80% 아래로', { size: 7.8, weight: 600, fill: COLOR.soft, anchor: 'middle' });
  b += t(150 + 466 * 0.9, 163, '꽉 채움 → 발열·소음', { size: 7.4, fill: COLOR.over, anchor: 'middle' });
  b += t(150, 180, '0%', { size: 7, fill: COLOR.mute });
  b += t(616, 180, '100%', { size: 7, fill: COLOR.mute, anchor: 'end' });
  b += t(24, 202, 'W만 맞추고 사면 상자를 열고 나서 커넥터가 모자란 걸 압니다 — 순서가 전부입니다.', { size: 8.4, weight: 600, fill: COLOR.text });
  return figure(
    '파워 확인 순서 — 커넥터·규격·용량',
    W, 214, b,
    '그래픽카드용 파워는 와트보다 커넥터가 먼저 막습니다. 12V-2x6 단자가 있는지, ATX 3.1 규격인지 확인한 뒤에 카드 TDP와 CPU, 나머지 부품을 더해 1.3배 한 용량을 고르면 최대 부하에서도 용량의 80% 아래에 머뭅니다. 효율은 부하가 용량의 절반 안팎일 때 가장 높습니다.'
  );
}

function boostVsSustained() {
  const W = 640;
  let b = '';
  b += t(24, 24, '부스트 구간과 지속 구간 — 벤치마크가 재는 곳, 실사용이 사는 곳', { weight: 600, size: 12.5 });
  // 왼쪽 그래프: 시간 축, 속도(전력) 곡선 + 온도 곡선
  const x0 = 40, y0 = 190, gw = 330, gh = 120;
  b += '<path d="M' + x0 + ' ' + (y0 - gh) + ' L' + x0 + ' ' + y0 + ' L' + (x0 + gw) + ' ' + y0 + '" fill="none" stroke="' + COLOR.line + '" stroke-width="1.2"/>';
  b += t(x0 + gw, y0 + 14, '시간 →', { size: 7.6, fill: COLOR.mute, anchor: 'end' });
  b += t(x0 - 4, y0 - gh + 4, '속도', { size: 7.6, fill: COLOR.mute, anchor: 'end' });
  // 부스트 구간 음영
  b += rect(x0 + 1, y0 - gh, 70, gh, COLOR.soft, { r: 0 });
  b += t(x0 + 36, y0 - gh + 14, '부스트', { size: 8, weight: 600, fill: COLOR.accent, anchor: 'middle' });
  b += t(x0 + 36, y0 - gh + 26, '(짧음)', { size: 7, fill: COLOR.mute, anchor: 'middle' });
  // 두꺼운 노트북 곡선 (높은 지속)
  b += '<path d="M' + (x0 + 2) + ' ' + (y0 - 100) + ' L' + (x0 + 70) + ' ' + (y0 - 100) + ' C' + (x0 + 100) + ' ' + (y0 - 100) + ' ' + (x0 + 110) + ' ' + (y0 - 62) + ' ' + (x0 + 140) + ' ' + (y0 - 62) + ' L' + (x0 + gw - 4) + ' ' + (y0 - 62) + '" fill="none" stroke="' + COLOR.fit + '" stroke-width="2.4"/>';
  // 얇은 노트북 곡선 (낮은 지속)
  b += '<path d="M' + (x0 + 2) + ' ' + (y0 - 100) + ' L' + (x0 + 70) + ' ' + (y0 - 100) + ' C' + (x0 + 90) + ' ' + (y0 - 100) + ' ' + (x0 + 95) + ' ' + (y0 - 34) + ' ' + (x0 + 120) + ' ' + (y0 - 34) + ' L' + (x0 + gw - 4) + ' ' + (y0 - 34) + '" fill="none" stroke="' + COLOR.over + '" stroke-width="2.4" stroke-dasharray="5 3"/>';
  b += t(x0 + gw - 8, y0 - 68, '두꺼운·냉각 여유 → 지속 성능 높음', { size: 7.6, weight: 600, fill: COLOR.fit, anchor: 'end' });
  b += t(x0 + gw - 8, y0 - 22, '얇은 → 상한에 빨리 닿아 더 낮춤', { size: 7.6, weight: 600, fill: COLOR.over, anchor: 'end' });
  b += t(x0 + 200, y0 - 108, '같은 칩, 같은 이름', { size: 7.4, fill: COLOR.mute, anchor: 'middle' });
  // 오른쪽: 구간별 작업
  b += t(400, 60, '어느 구간에 사는 작업인가', { size: 9.6, weight: 600, fill: COLOR.text });
  const rows = [
    ['앞쪽(부스트)', '저장 후 빌드 · 편집 · 자동완성', COLOR.accent],
    ['뒤쪽(지속)', '전체 빌드 · 에뮬레이터 상시', COLOR.fit],
    ['뒤쪽(지속)', '로컬 LLM — 몇 분씩 연속 계산', COLOR.over],
  ];
  rows.forEach((r, i) => {
    const y = 70 + i * 38;
    b += rect(400, y, 216, 32, COLOR.soft, { r: 5, stroke: r[2] });
    b += t(410, y + 13, r[0], { size: 8.2, weight: 600, fill: r[2] });
    b += t(410, y + 25, r[1], { size: 7.4, fill: COLOR.mute });
  });
  b += t(400, 198, '벤치마크 점수는 앞쪽을 재고, 개발·추론 체감은 뒤쪽이 정합니다', { size: 7.8, weight: 600, fill: COLOR.text });
  return figure(
    '부스트 구간 vs 지속 구간',
    W, 212, b,
    '칩은 처음 짧은 동안만 높은 전력으로 빠르게 돌다가 열이 쌓이면 상한에 닿아 속도를 낮춥니다. 얇은 노트북은 열을 버릴 공간이 적어 같은 칩이라도 지속 구간이 더 낮게 자리 잡고, 전체 빌드나 로컬 LLM처럼 몇 분씩 이어지는 작업은 그 뒤쪽 구간에서 체감이 정해집니다.'
  );
}

function tbwWhichFirst() {
  const W = 640;
  let b = '';
  b += t(24, 24, 'SSD 보증은 "기간 또는 TBW 중 먼저" — 개발용이면 거의 늘 기간이 먼저', { weight: 600, size: 12.5 });
  // 로그 눈금: 1년~1000년
  const x0 = 120, span = 300;
  const X = (y) => x0 + span * Math.log10(y) / 3;
  b += t(24, 52, '1TB TLC(600TBW) 기준, 하루 쓰기량별 TBW 도달까지', { size: 8.6, fill: COLOR.mute });
  [1, 10, 100, 1000].forEach((y) => {
    b += '<path d="M' + X(y) + ' 64 L' + X(y) + ' 160" stroke="' + COLOR.line + '" stroke-width="0.8" stroke-dasharray="2 3"/>';
    b += t(X(y), 174, y + '년', { size: 7.4, fill: COLOR.mute, anchor: 'middle' });
  });
  const rows = [
    ['5 GB/일 · 웹 개발', 329],
    ['30 GB/일 · 도커·빌드', 55],
    ['100 GB/일 · 모델 받고 지움', 16],
  ];
  rows.forEach((r, i) => {
    const y = 72 + i * 28;
    b += t(x0 - 8, y + 13, r[0], { size: 8, fill: COLOR.text, anchor: 'end' });
    b += rect(x0, y + 2, X(r[1]) - x0, 16, COLOR.fit, { r: 3 });
    b += t(X(r[1]) + 6, y + 14, '약 ' + r[1] + '년', { size: 8, weight: 600, fill: COLOR.fit });
  });
  // 보증 5년 선
  b += '<path d="M' + X(5) + ' 62 L' + X(5) + ' 160" stroke="' + COLOR.over + '" stroke-width="2"/>';
  b += t(X(5), 60, '보증 5년', { size: 8, weight: 700, fill: COLOR.over, anchor: 'middle' });
  b += t(24, 196, '로그 눈금 — 막대가 보증선을 넘으면 기간 보증이 먼저 끝납니다(제품마다 TBW 다름, 사양표 확인)', { size: 7.8, fill: COLOR.mute });
  // 오른쪽: 그래도 조심할 조합
  b += t(456, 60, '그래도 조심할 조합', { size: 9.6, weight: 600, fill: COLOR.text });
  const cautions = [
    ['QLC + 작은 용량', 'TBW가 같은 용량 TLC의 절반 정도'],
    ['빈 공간이 없음', '실제 쓰기량이 늘어남 — 여유를 둘 것'],
    ['대개 용량이 먼저 참', '닳기 전에 꽉 차는 쪽이 흔함'],
  ];
  cautions.forEach((c, i) => {
    const y = 70 + i * 40;
    b += rect(456, y, 160, 34, COLOR.soft, { r: 5, stroke: COLOR.line });
    b += t(464, y + 14, c[0], { size: 8.4, weight: 600, fill: COLOR.text });
    b += t(464, y + 27, c[1], { size: 7, fill: COLOR.mute });
  });
  return figure(
    'TBW와 보증 기간, 무엇이 먼저 오나',
    W, 208, b,
    'SSD 보증은 기간과 TBW 중 먼저 닿는 쪽에서 끝납니다. 1TB TLC 600TBW 기준으로 하루 5GB면 약 329년, 30GB면 약 55년, 100GB를 써도 약 16년이 걸려 5년 보증 기간이 훨씬 먼저 옵니다. 조심할 것은 QLC 소용량, 빈 공간 부족, 그리고 닳기 전에 용량이 먼저 차는 경우입니다.'
  );
}

function fanCurveFloor() {
  const W = 640;
  let b = '';
  b += t(24, 24, '켤 때 돌다 멈추는 케이스 팬 — 점호 뒤에 보드의 지시가 옵니다', { weight: 600, size: 12.5 });
  // 왼쪽: 시간축 — 켤 때 전속 → 제어 잡힘 → 지시대로
  b += t(24, 52, '켜는 순간부터', { size: 9, weight: 600, fill: COLOR.text });
  b += rect(24, 62, 96, 44, COLOR.soft, { r: 6, stroke: COLOR.accent });
  b += t(72, 80, '몇 초: 전속', { size: 8.6, weight: 600, fill: COLOR.accent, anchor: 'middle' });
  b += t(72, 96, '제어 전 점호', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
  b += '<path d="M122 84 L138 84 M132 79 L138 84 L132 89" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.6"/>';
  b += rect(140, 62, 96, 44, COLOR.soft, { r: 6, stroke: COLOR.fit });
  b += t(188, 80, '보드가 넘겨받음', { size: 8.6, weight: 600, fill: COLOR.fit, anchor: 'middle' });
  b += t(188, 96, '곡선대로 지시', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
  b += t(24, 126, '→ 켤 때 돌았다면 팬·선은 살아 있음', { size: 8, weight: 600, fill: COLOR.text });
  // 판정 박스
  b += rect(24, 138, 212, 56, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(34, 156, '부하 걸면 다시 돈다 → 저온 정지(정상)', { size: 8, weight: 600, fill: COLOR.fit });
  b += t(34, 172, '끝까지 안 돈다 → 곡선 하한·제어 방식', { size: 8, weight: 600, fill: COLOR.over });
  b += t(34, 187, '켤 때도 안 돈다 → 연결·팬 수명', { size: 7.6, fill: COLOR.mute });
  // 오른쪽: 팬 곡선 그래프
  const gx = 280, gy = 190, gw = 320, gh = 130;
  b += '<path d="M' + gx + ' ' + (gy - gh) + ' L' + gx + ' ' + gy + ' L' + (gx + gw) + ' ' + gy + '" fill="none" stroke="' + COLOR.line + '" stroke-width="1.2"/>';
  b += t(gx + gw, gy + 14, '온도 →', { size: 7.6, fill: COLOR.mute, anchor: 'end' });
  b += t(gx - 4, gy - gh + 6, '지시 속도', { size: 7.6, fill: COLOR.mute, anchor: 'end' });
  // 최소 시동선
  const floorY = gy - 46;
  b += rect(gx + 1, floorY, gw - 1, gy - floorY - 1, COLOR.soft, { r: 0 });
  b += '<path d="M' + gx + ' ' + floorY + ' L' + (gx + gw) + ' ' + floorY + '" stroke="' + COLOR.over + '" stroke-width="1.6" stroke-dasharray="5 3"/>';
  b += t(gx + 6, floorY + 12, '- - 이 팬이 돌기 시작하는 최소 속도', { size: 7.6, weight: 600, fill: COLOR.over });
  b += t(gx + 70, gy - 14, '이 아래 지시 = 팬은 섬', { size: 7.6, fill: COLOR.over, anchor: 'middle' });
  // 낮은 곡선 (문제)
  b += '<path d="M' + gx + ' ' + (gy - 22) + ' L' + (gx + 150) + ' ' + (gy - 22) + ' L' + (gx + 300) + ' ' + (gy - 120) + '" fill="none" stroke="' + COLOR.over + '" stroke-width="2.2"/>';
  // 올린 곡선 (처방)
  b += '<path d="M' + gx + ' ' + (gy - 60) + ' L' + (gx + 150) + ' ' + (gy - 60) + ' L' + (gx + 300) + ' ' + (gy - 124) + '" fill="none" stroke="' + COLOR.fit + '" stroke-width="2.2" stroke-dasharray="6 3"/>';
  b += t(gx + 10, gy - gh + 12, '처방: 저온 구간을 시동선 위로 → 멈추지 않음', { size: 7.6, weight: 600, fill: COLOR.fit });
  b += t(gx, 212, '갈래 ③: 4핀=신호(PWM)·3핀=전압(DC) — 헤더 설정이 핀 수와 맞는지도 확인', { size: 7.8, fill: COLOR.mute });
  return figure(
    '팬 곡선과 최소 시동선',
    W, 222, b,
    '켤 때 몇 초간의 전속은 메인보드가 팬 제어를 넘겨받기 전의 점호이고, 그 뒤에는 보드의 곡선이 속도를 지시합니다. 저온 구간 지시가 팬이 돌기 시작하는 최소 속도보다 낮으면 팬은 서 버리므로, 부하에서 다시 도는지로 가른 뒤 곡선의 저온 구간을 올리거나 제어 방식을 핀 수에 맞춥니다.'
  );
}

function psuLossHours() {
  const W = 640;
  let b = '';
  b += t(24, 24, '80PLUS 등급 차이 = 버리는 열의 차이 × 켜 둔 시간', { weight: 600, size: 12.5 });
  // 왼쪽: 부품 400W 순간의 벽 전력
  b += t(24, 52, '부품이 400W를 쓰는 순간(고부하)', { size: 9, weight: 600, fill: COLOR.text });
  const scale = 0.4; // px per W
  const rows = [['브론즈(85%)', 471, COLOR.over], ['골드(90%)', 444, COLOR.fit]];
  rows.forEach((r, i) => {
    const y = 64 + i * 34;
    b += t(24, y + 15, r[0], { size: 8.4, fill: COLOR.text });
    b += rect(104, y + 3, 400 * scale, 18, COLOR.soft, { r: 3, stroke: COLOR.line });
    b += rect(104 + 400 * scale, y + 3, (r[1] - 400) * scale, 18, r[2], { r: 0 });
    b += t(104 + r[1] * scale + 6, y + 16, '벽에서 ' + r[1] + 'W', { size: 8.2, weight: 600, fill: r[2] });
  });
  b += t(104 + 200 * scale, 140, '부품 몫 400W', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
  b += t(24, 162, '차이 약 26W — 손실은 열이 되고, 이게 등급의 전부', { size: 8.4, weight: 600, fill: COLOR.text });
  b += t(24, 180, '가벼운 작업(부품 60W 안팎)이면 차이는 약 4W', { size: 8, fill: COLOR.mute });
  // 오른쪽: 하루 고부하 시간별 월 절감
  b += t(380, 52, '하루 고부하 시간별 월 절감(400W 기준)', { size: 9, weight: 600, fill: COLOR.text });
  const bars = [['2시간', 1.6], ['8시간', 6.3], ['24시간', 18.8]];
  const bx = 430, bmax = 170, kmax = 18.8;
  bars.forEach((r, i) => {
    const y = 66 + i * 32;
    b += t(bx - 8, y + 14, r[0], { size: 8.4, fill: COLOR.text, anchor: 'end' });
    const w = Math.max(4, bmax * r[1] / kmax);
    b += rect(bx, y + 2, w, 18, i === 2 ? COLOR.fit : COLOR.accent, { r: 3 });
    b += t(bx + w + 6 > 600 ? bx + w - 6 : bx + w + 6, y + 15, '약 ' + r[1] + ' kWh', { size: 8, weight: 600, fill: bx + w + 6 > 600 ? COLOR.soft : COLOR.text, anchor: bx + w + 6 > 600 ? 'end' : 'start' });
  });
  b += t(380, 180, '회수 기간 = 웃돈 ÷ (월 절감 × 우리 집 단가)', { size: 8, fill: COLOR.mute });
  b += t(24, 204, '골드 값어치는 등급표가 아니라 "켜 두는 시간"이 정합니다 — 상시 가동·고부하일수록 커집니다.', { size: 8.4, weight: 600, fill: COLOR.text });
  return figure(
    '등급 차이와 켜 둔 시간',
    W, 216, b,
    '부품이 400W를 쓰는 순간 브론즈는 벽에서 약 471W, 골드는 약 444W를 끌어와 차이는 약 26W이고 이 손실은 열이 됩니다. 이 차이가 하루 2시간이면 월 약 1.6kWh, 8시간이면 약 6.3kWh, 24시간이면 약 18.8kWh로 커지므로 골드의 값어치는 켜 두는 시간이 정합니다.'
  );
}

function m2ShapeVsLane() {
  const W = 640;
  let b = '';
  b += t(24, 24, 'M.2는 생김새 — 속도를 정하는 건 안의 방식(SATA / NVMe)', { weight: 600, size: 12.5 });
  // 왼쪽: 같은 막대 두 개
  const stick = (x, y, label, color) => {
    let o = rect(x, y, 150, 30, COLOR.soft, { r: 4, stroke: color });
    for (let k = 0; k < 4; k++) o += rect(x + 30 + k * 26, y + 8, 18, 14, COLOR.line, { r: 2 });
    o += t(x + 75, y + 46, label, { size: 8.4, weight: 600, fill: color, anchor: 'middle' });
    return o;
  };
  b += stick(24, 48, '겉: M.2  /  안: SATA', COLOR.over);
  b += stick(24, 110, '겉: M.2  /  안: NVMe', COLOR.fit);
  b += t(24, 176, '겉모양으론 구별 어려움 — 표기·속도로', { size: 8, fill: COLOR.mute });
  // 오른쪽: 표기된 순차 읽기 막대
  b += t(214, 52, '표기된 순차 읽기(MB/s) → 정체', { size: 9, weight: 600, fill: COLOR.text });
  const rows = [
    ['SATA', 550, '약 550 — 규격 한계', COLOR.over],
    ['NVMe Gen3', 3500, '3,000~3,500', COLOR.accent],
    ['NVMe Gen4', 7000, '6,000~7,000', COLOR.accent],
    ['NVMe Gen5', 12000, '12,000 이상', COLOR.fit],
  ];
  const x0 = 290, wmax = 260;
  rows.forEach((r, i) => {
    const y = 62 + i * 28;
    b += t(x0 - 8, y + 14, r[0], { size: 8.2, fill: COLOR.text, anchor: 'end' });
    const w = Math.max(6, wmax * r[1] / 12000);
    b += rect(x0, y + 2, w, 18, r[3], { r: 3 });
    const inside = w > 120;
    b += t(inside ? x0 + w - 6 : x0 + w + 6, y + 15, r[2], { size: 7.8, weight: 600, fill: inside ? COLOR.soft : COLOR.text, anchor: inside ? 'end' : 'start' });
  });
  b += t(214, 186, '"550"이 보이면 SATA — 개발 작업 체감 차이는 숫자보다 작습니다', { size: 8, weight: 600, fill: COLOR.text });
  return figure(
    'M.2 모양과 SATA·NVMe',
    W, 198, b,
    'M.2는 SSD의 생김새를 가리키는 이름이라 그 안에 SATA 방식이 들어 있을 수도 NVMe 방식이 들어 있을 수도 있습니다. 표기된 순차 읽기가 약 550MB/s면 SATA, 3,000MB/s대 이상이면 NVMe이고 세대에 따라 더 올라가지만, 개발 작업에서 느끼는 차이는 숫자 차이보다 작습니다.'
  );
}

function monitorThreeStates() {
  const W = 640;
  let b = '';
  b += t(24, 24, '모니터의 세 상태 — 수명을 쓰는 건 "화면을 켜 둔 시간"', { weight: 600, size: 12.5 });
  const cols = [
    ['표시 중', COLOR.over, ['백라이트 켜짐', '수명을 쓰는 상태', '전기: 정상 소비'], '일하는 시간'],
    ['절전 / 버튼으로 끔', COLOR.fit, ['백라이트 꺼짐', '사실상 쉬는 상태', '전기: 극히 적음(신호 대기)'], '둘의 수명 차이는 거의 없음'],
    ['멀티탭 차단', COLOR.accent, ['완전히 꺼짐', 'LCD는 무해', '대기 전력도 0'], 'OLED는 예외 — 케어가 못 돎'],
  ];
  cols.forEach((c, i) => {
    const x = 24 + i * 202;
    b += rect(x, 40, 188, 30, c[1], { r: 6 });
    b += t(x + 94, 60, c[0], { size: 10, weight: 700, fill: COLOR.soft, anchor: 'middle' });
    b += rect(x, 74, 188, 84, COLOR.soft, { r: 6, stroke: c[1] });
    c[2].forEach((line, j) => {
      b += t(x + 12, 96 + j * 22, line, { size: 8.6, weight: j === 1 ? 600 : 400, fill: j === 1 ? c[1] : COLOR.text });
    });
    b += t(x + 94, 176, c[3], { size: 8, weight: 600, fill: COLOR.mute, anchor: 'middle' });
  });
  b += '<path d="M214 115 L224 115 M219 110 L224 115 L219 120" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.4"/>';
  b += '<path d="M416 115 L426 115 M421 110 L426 115 L421 120" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.4"/>';
  b += t(24, 200, '매일 버튼으로 끄면 아끼는 건 미미한 대기 전력 — 대신 버튼 접점을 매일 씁니다', { size: 8.4, weight: 600, fill: COLOR.text });
  return figure(
    '모니터의 세 상태',
    W, 212, b,
    '모니터 수명을 쓰는 것은 백라이트가 켜진 채 화면을 표시하는 시간이라, 컴퓨터가 꺼져 절전에 들어간 상태와 버튼으로 끈 상태는 수명 면에서 거의 같습니다. 멀티탭으로 전원을 끊는 것은 일반 모니터에는 무해하지만, OLED는 대기 전원으로 패널 케어를 돌리는 제품이 많아 예외입니다.'
  );
}

function quantFit16gb() {
  const W = 640;
  let b = '';
  b += t(24, 24, '16GB 카드라면 — "작은 모델을 Q8로"보다 "큰 모델을 Q4로"', { weight: 600, size: 12.5 });
  const x0 = 150, scale = 20; // px per GB
  const limit = 16;
  b += t(24, 50, '필요 메모리(GB) · ollama 배포 파일 실측 기준', { size: 8.4, fill: COLOR.mute });
  const rows = [
    ['14B · Q4', 10.6, '여유', COLOR.fit],
    ['14B · Q5', 12.1, '들어감', COLOR.fit],
    ['22B · Q4', 15.7, '빠듯, 대체로 이쪽', COLOR.accent],
    ['14B · Q8', 17.0, '안 들어감', COLOR.over],
  ];
  rows.forEach((r, i) => {
    const y = 60 + i * 30;
    b += t(x0 - 8, y + 14, r[0], { size: 8.6, weight: 600, fill: COLOR.text, anchor: 'end' });
    b += rect(x0, y + 2, r[1] * scale, 18, r[3], { r: 3 });
    b += t(x0 + limit * scale + 12, y + 15, '약 ' + r[1] + 'GB · ' + r[2], { size: 8, weight: 600, fill: r[3] });
  });
  const lx = x0 + limit * scale;
  b += '<path d="M' + lx + ' 56 L' + lx + ' 182" stroke="' + COLOR.text + '" stroke-width="1.6" stroke-dasharray="5 3"/>';
  b += t(lx, 194, 'VRAM 16GB', { size: 8, weight: 700, fill: COLOR.text, anchor: 'middle' });
  // 오른쪽 아래: 양자화 사다리
  b += t(24, 214, '양자화 사다리:  Q2·Q3 품질 저하 체감  ·  Q4 균형점  ·  Q5 여유 있으면  ·  Q8 용량 대비 이득 작음', { size: 8, fill: COLOR.mute });
  return figure(
    '같은 16GB, 무엇을 올리나',
    W, 226, b,
    '14B 모델은 Q4로 약 10.6GB, Q5로 약 12.1GB, Q8로 약 17.0GB가 필요해 16GB 카드에서는 Q8이 들어가지 않습니다. 같은 16GB라면 22B 모델을 Q4로 올리는 쪽이 약 15.7GB로 빠듯하게 들어가고, 더 큰 모델의 이득이 정밀도 차이보다 커서 대체로 낫습니다. Q4 아래로 내리는 것은 권하지 않습니다.'
  );
}

function ramNotchKey() {
  const W = 640;
  let b = '';
  b += t(24, 24, '램의 홈과 슬롯의 턱 — 방향이 틀리면 대개 끝까지 안 들어갑니다', { weight: 600, size: 12.5 });
  const scene = (x, label, notchX, keyX, ok) => {
    const c = ok ? COLOR.fit : COLOR.over;
    let o = t(x + 120, 50, label, { size: 9.4, weight: 700, fill: c, anchor: 'middle' });
    // 램 모듈
    const ry = ok ? 70 : 58;
    o += rect(x, ry, 240, 40, COLOR.soft, { r: 3, stroke: c });
    for (let k = 0; k < 4; k++) o += rect(x + 18 + k * 56, ry + 8, 36, 16, COLOR.line, { r: 2 });
    // 홈(노치): 아랫변의 빈칸
    o += rect(x + notchX, ry + 32, 10, 9, COLOR.soft, { r: 0 });
    o += '<path d="M' + (x + notchX) + ' ' + (ry + 40) + ' L' + (x + notchX) + ' ' + (ry + 32) + ' L' + (x + notchX + 10) + ' ' + (ry + 32) + ' L' + (x + notchX + 10) + ' ' + (ry + 40) + '" fill="none" stroke="' + c + '" stroke-width="1.2"/>';
    // 슬롯
    o += rect(x - 6, 112, 252, 22, COLOR.soft, { r: 3, stroke: COLOR.line });
    o += rect(x + keyX, 104, 8, 10, COLOR.text, { r: 1 });
    o += t(x + keyX + 4, 148, '턱', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
    o += t(x + notchX + 5, ry - 4, '홈', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
    return o;
  };
  // 바른 방향: 홈과 턱이 같은 자리
  b += scene(24, '바른 방향 — 홈과 턱이 맞물려 끝까지, 걸쇠 딸깍', 98, 99, true);
  // 거꾸로: 홈이 반대편으로 가서 턱에 걸림
  b += scene(352, '거꾸로 — 홈이 반대편, 턱에 걸려 반쯤에서 멈춤', 132, 99, false);
  // 판정 띠
  b += rect(24, 160, 592, 44, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 178, '전원 안 넣음 → 살펴보고 다시 꽂기', { size: 8.4, weight: 600, fill: COLOR.fit });
  b += t(236, 178, '전원 넣음 → 켜 보고 한 장씩 격리', { size: 8.4, weight: 600, fill: COLOR.accent });
  b += t(436, 178, '타는 냄새 → 즉시 전원 차단', { size: 8.4, weight: 600, fill: COLOR.over });
  b += t(36, 196, '힘이 많이 든다는 것 자체가 방향이 틀렸다는 신호 — 방향이 맞으면 적은 힘으로 들어갑니다', { size: 7.8, fill: COLOR.mute });
  return figure(
    '램의 홈과 슬롯의 턱',
    W, 214, b,
    '데스크톱 램은 가운데에서 비켜난 홈이 슬롯의 턱과 맞물릴 때만 끝까지 들어가고 양쪽 걸쇠가 잠깁니다. 거꾸로 밀면 홈이 반대편에 와서 턱에 걸리므로 대개 반쯤에서 멈추고, 판정은 그 상태로 전원을 넣었는지에 따라 살펴보고 다시 꽂기, 켜 보고 한 장씩 격리하기, 타는 냄새가 나면 즉시 차단으로 갈립니다.'
  );
}

function ramOverflow16() {
  const W = 640;
  let b = '';
  b += t(24, 24, '16GB 시스템 램 — 기본 몫 위에 "VRAM을 넘친 만큼"이 얹힙니다', { weight: 600, size: 12.5 });
  b += t(24, 46, '8GB 카드(예: 5060)로 Q4 모델을 돌릴 때', { size: 8.4, fill: COLOR.mute });
  const x0 = 170, scale = 14; // px per GB
  const base = 7; // 6~8GB 의 가운데
  const rows = [
    ['14B (넘침 +2.6GB)', 2.6, '16GB로 됩니다', COLOR.fit],
    ['22B (넘침 +7.7GB)', 7.7, '빠듯 — 다른 프로그램 닫기', COLOR.accent],
    ['32B (넘침 +14.2GB)', 14.2, '16GB로는 안 됨 → 32GB', COLOR.over],
  ];
  rows.forEach((r, i) => {
    const y = 60 + i * 40;
    b += t(x0 - 8, y + 16, r[0], { size: 8.4, weight: 600, fill: COLOR.text, anchor: 'end' });
    b += rect(x0, y + 4, base * scale, 20, COLOR.soft, { r: 3, stroke: COLOR.line });
    b += t(x0 + base * scale / 2, y + 18, 'OS·앱 6~8', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
    const w = Math.min(r[1], 22 - base) * scale;
    b += rect(x0 + base * scale, y + 4, w, 20, r[3], { r: 0 });
    b += t(x0 + 22 * scale + 8, y + 18, r[2], { size: 8, weight: 600, fill: r[3] });
  });
  const lx = x0 + 16 * scale;
  b += '<path d="M' + lx + ' 56 L' + lx + ' 186" stroke="' + COLOR.text + '" stroke-width="1.6" stroke-dasharray="5 3"/>';
  b += t(lx, 198, '16GB', { size: 8, weight: 700, fill: COLOR.text, anchor: 'middle' });
  b += t(24, 216, '넘친 양 = 모델이 필요한 메모리 − 내 VRAM — 그래서 램 요구량은 GPU가 정합니다', { size: 8.2, fill: COLOR.mute });
  return figure(
    '16GB에 얹히는 넘침',
    W, 226, b,
    '16GB 시스템에서는 윈도우와 쓰던 프로그램이 6~8GB를 먼저 쓰고, 그 위에 모델이 VRAM을 넘친 만큼이 얹힙니다. 8GB 카드로 14B를 돌리면 약 2.6GB가 넘쳐 16GB로 되고, 22B는 약 7.7GB로 빠듯하며, 32B는 약 14.2GB가 넘쳐 16GB로는 안 되는 경우라 그때가 32GB를 살 자리입니다.'
  );
}

function hubUnderRouter() {
  const W = 640;
  let b = '';
  b += t(24, 24, '포트가 모자랄 때 — 공유기는 하나, 그 아래로 허브', { weight: 600, size: 12.5 });
  const box = (x, y, w, label, c) => rect(x, y, w, 26, COLOR.soft, { r: 5, stroke: c }) + t(x + w / 2, y + 17, label, { size: 8.6, weight: 600, fill: c, anchor: 'middle' });
  const arrowR = (x1, x2, y) => '<path d="M' + x1 + ' ' + y + ' L' + x2 + ' ' + y + ' M' + (x2 - 5) + ' ' + (y - 4) + ' L' + x2 + ' ' + y + ' L' + (x2 - 5) + ' ' + (y + 4) + '" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.4"/>';
  // 왼쪽: 바른 순서
  b += t(24, 50, '바른 순서 — 전부 한 식구', { size: 9.4, weight: 700, fill: COLOR.fit });
  b += box(24, 62, 60, '인터넷', COLOR.mute);
  b += arrowR(86, 100, 75);
  b += box(102, 62, 64, '공유기', COLOR.fit);
  b += arrowR(168, 182, 75);
  b += box(184, 62, 72, '스위칭허브', COLOR.fit);
  b += arrowR(258, 272, 75);
  b += box(274, 62, 40, '기기', COLOR.mute);
  b += '<path d="M134 90 L134 108 L182 108" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.4"/>';
  b += box(184, 96, 72, '공유기 직결', COLOR.mute);
  b += t(24, 140, '주소는 공유기가 나눠 줌 → 허브 아래 기기도 같은 네트워크', { size: 7.8, fill: COLOR.mute });
  // 오른쪽: 공유기 아래 공유기
  b += t(340, 50, '공유기 아래 공유기 — 관리자가 둘', { size: 9.4, weight: 700, fill: COLOR.over });
  b += box(340, 62, 64, '공유기', COLOR.over);
  b += arrowR(406, 420, 75);
  b += box(422, 62, 64, '공유기', COLOR.over);
  b += t(494, 79, '이중 NAT', { size: 8.2, weight: 600, fill: COLOR.over });
  b += t(340, 108, '기기끼리 서로 못 보거나 일부 기능이 꼬일 수 있음', { size: 7.8, fill: COLOR.mute });
  b += t(340, 126, '남는 공유기는 AP(브리지) 모드 → "와이파이 나오는 허브"', { size: 7.8, weight: 600, fill: COLOR.fit });
  // 아래: 고를 때 두 가지
  b += rect(24, 152, 592, 46, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 170, '허브 고를 때 ① 포트 수 = 기기 수 + 여유 한둘 (공유기로 가는 선도 한 칸)', { size: 8.4, weight: 600, fill: COLOR.text });
  b += t(36, 188, '② 등급 = 기가(1G) 기본 · 10/100 구형은 지나는 기기 전부를 100Mbps에 가둠', { size: 8.4, weight: 600, fill: COLOR.text });
  return figure(
    '공유기 하나, 그 아래 허브',
    W, 210, b,
    '집에 인터넷 회선이 하나면 공유기는 하나로 충분하고, 포트가 모자랄 때는 공유기 아래에 스위칭허브를 붙여야 허브 아래 기기까지 같은 네트워크가 됩니다. 공유기 아래 공유기를 그대로 붙이면 관리자가 둘인 구조가 되어 문제가 생길 수 있어, 남는 공유기는 AP 모드로 바꿔 씁니다. 허브는 포트 수와 기가 등급만 보면 됩니다.'
  );
}

function xmpOffOn() {
  const W = 640;
  let b = '';
  b += t(24, 24, 'XMP·EXPO를 안 켜면 — 산 램이 기본 속도(JEDEC)로 돕니다', { weight: 600, size: 12.5 });
  b += t(24, 46, '두 장(듀얼 채널) 대역폭 GB/s · 대역폭 = 클럭 × 8바이트 × 장수', { size: 8.4, fill: COLOR.mute });
  const x0 = 130, scale = 3.6; // px per GB/s
  const rows = [
    ['DDR5-5600', 76.8, 89.6, '+17%'],
    ['DDR5-6000', 76.8, 96.0, '+25%'],
    ['DDR4-3200', 34.1, 51.2, '+50%'],
  ];
  rows.forEach((r, i) => {
    const y = 60 + i * 44;
    b += t(x0 - 10, y + 22, r[0], { size: 9, weight: 700, fill: COLOR.text, anchor: 'end' });
    b += rect(x0, y + 2, r[1] * scale, 16, COLOR.line, { r: 2 });
    b += t(x0 + r[1] * scale + 6, y + 14, '안 켬 ' + r[1], { size: 7.8, fill: COLOR.mute });
    b += rect(x0, y + 20, r[2] * scale, 16, COLOR.fit, { r: 2 });
    b += t(x0 + r[2] * scale + 6, y + 32, '켬 ' + r[2] + ' (' + r[3] + ')', { size: 7.8, weight: 600, fill: COLOR.fit });
  });
  b += rect(24, 196, 592, 22, COLOR.soft, { r: 5, stroke: COLOR.line });
  b += t(36, 211, 'DDR4 쪽 손해가 큼(기본 2133과 표기 3200의 간격) · 체감은 CPU로 넘어가는 작업에서만 · 노트북은 대개 설정 없음', { size: 7.8, fill: COLOR.text });
  return figure(
    'XMP 안 켰을 때와 켰을 때',
    W, 228, b,
    '램은 기본으로 업계 표준 속도(DDR5 4800, DDR4 2133)로 돌고, 상자에 적힌 속도는 XMP·EXPO 프로필을 켜야 나옵니다. 두 장 기준으로 DDR5-6000은 약 76.8에서 96.0GB/s로 25%, DDR4-3200은 약 34.1에서 51.2GB/s로 50% 오르지만, 체감은 CPU로 넘어가는 작업에서 주로 납니다.'
  );
}

function psuCapCeiling() {
  const W = 640;
  let b = '';
  b += t(24, 24, '파워 용량은 "천장" — 실제로 나가는 전기는 부품과 부하가 정합니다', { weight: 600, size: 12.5 });
  const col = (x, label, capH) => {
    const base = 190;
    let o = rect(x, base - capH, 90, capH, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 45, base - capH - 6, label, { size: 8.6, weight: 700, fill: COLOR.text, anchor: 'middle' });
    // 같은 부품·같은 일 → 같은 높이
    o += rect(x + 1, base - 30, 88, 29, COLOR.fit, { r: 0 });
    o += t(x + 45, base - 12, '웹서핑', { size: 7.6, weight: 600, fill: COLOR.soft, anchor: 'middle' });
    o += '<path d="M' + x + ' ' + (base - 78) + ' L' + (x + 90) + ' ' + (base - 78) + '" stroke="' + COLOR.over + '" stroke-width="1.6" stroke-dasharray="4 3"/>';
    return o;
  };
  b += col(40, '500W 파워', 120);
  b += col(170, '1000W 파워', 140);
  b += t(300, 116, '— 게임 중(같은 높이)', { size: 7.8, weight: 600, fill: COLOR.over });
  b += t(300, 166, '— 웹서핑(같은 높이)', { size: 7.8, weight: 600, fill: COLOR.fit });
  b += t(40, 206, '같은 부품이 같은 일을 하면 끌어 쓰는 전기는 사실상 같음', { size: 8, fill: COLOR.mute });
  // 오른쪽: 정하는 것 셋
  b += t(430, 56, '전기 사용을 정하는 것', { size: 9.6, weight: 600, fill: COLOR.text });
  const rows = [
    ['① 부품 구성', '그래픽카드가 가장 큰 몫', COLOR.text],
    ['② 그 순간의 부하', '게임 시간이 대부분을 정함', COLOR.text],
    ['③ 효율(낭비 몫)', '용량이 몇 % 끼어드는 유일한 자리', COLOR.mute],
  ];
  rows.forEach((r, i) => {
    const y = 66 + i * 42;
    b += rect(430, y, 186, 36, COLOR.soft, { r: 5, stroke: COLOR.line });
    b += t(440, y + 15, r[0], { size: 8.8, weight: 600, fill: r[2] });
    b += t(440, y + 28, r[1], { size: 7.6, fill: COLOR.mute });
  });
  return figure(
    '용량은 천장, 소비는 부품',
    W, 218, b,
    '파워의 용량은 꺼내 쓸 수 있는 상한일 뿐이라, 같은 부품이 같은 일을 하면 500W 파워든 1000W 파워든 벽에서 끌어 쓰는 전기는 사실상 같습니다. 전기 사용은 부품 구성과 그 순간의 부하가 정하고, 용량은 효율이라는 낭비의 비율에만 몇 % 수준으로 끼어듭니다.'
  );
}

function eveningInOut() {
  const W = 640;
  let b = '';
  b += t(24, 24, '저녁 느림 — 유선 직결 한 번으로 집 안과 집 밖을 가릅니다', { weight: 600, size: 12.5 });
  const box = (x, y, w, label, c) => rect(x, y, w, 26, COLOR.soft, { r: 5, stroke: c }) + t(x + w / 2, y + 17, label, { size: 8.6, weight: 600, fill: c, anchor: 'middle' });
  const arrowR = (x1, x2, y) => '<path d="M' + x1 + ' ' + y + ' L' + x2 + ' ' + y + ' M' + (x2 - 5) + ' ' + (y - 4) + ' L' + x2 + ' ' + y + ' L' + (x2 - 5) + ' ' + (y + 4) + '" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.4"/>';
  // 경로
  b += box(24, 66, 130, '공용 구간 (동네가 나눠 씀)', COLOR.over);
  b += arrowR(156, 172, 79);
  b += box(174, 66, 90, '집 단자·모뎀', COLOR.mute);
  b += arrowR(266, 282, 79);
  b += box(284, 66, 70, '공유기', COLOR.fit);
  b += '<path d="M354 79 L376 79 L376 61 L398 61" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.4"/>';
  b += '<path d="M376 79 L376 97 L398 97" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.4" stroke-dasharray="4 3"/>';
  b += box(400, 48, 110, 'PC 유선 직결', COLOR.fit);
  b += box(400, 84, 110, '와이파이 기기', COLOR.fit);
  b += t(518, 65, '← 측정은 여기서', { size: 7.8, weight: 600, fill: COLOR.text });
  b += t(518, 101, '이웃 전파도 저녁에 붐빔', { size: 7.6, fill: COLOR.mute });
  // 구역 괄호
  const bracket = (x1, x2, y, label, c) => '<path d="M' + x1 + ' ' + (y - 6) + ' L' + x1 + ' ' + y + ' L' + x2 + ' ' + y + ' L' + x2 + ' ' + (y - 6) + '" fill="none" stroke="' + c + '" stroke-width="1.4"/>' + t((x1 + x2) / 2, y + 14, label, { size: 8.6, weight: 700, fill: c, anchor: 'middle' });
  b += bracket(24, 154, 128, '집 밖', COLOR.over);
  b += bracket(284, 510, 128, '집 안', COLOR.fit);
  // 결과
  b += rect(24, 156, 290, 46, COLOR.soft, { r: 6, stroke: COLOR.over });
  b += t(36, 174, '유선 직결도 저녁마다 뚝 → 집 밖', { size: 8.8, weight: 700, fill: COLOR.over });
  b += t(36, 192, '날짜·시각·측정값 며칠 치를 들고 점검 요청', { size: 7.8, fill: COLOR.text });
  b += rect(326, 156, 290, 46, COLOR.soft, { r: 6, stroke: COLOR.fit });
  b += t(338, 174, '유선은 멀쩡, 와이파이만 느림 → 집 안', { size: 8.8, weight: 700, fill: COLOR.fit });
  b += t(338, 192, '5GHz로 옮기기 · 채널 바꾸기가 처방', { size: 7.8, fill: COLOR.text });
  b += t(24, 226, '판정은 하나 — 유선 직결로 같은 조건에서 낮에 한 번, 저녁에 한 번 재서 비교', { size: 8.2, weight: 600, fill: COLOR.mute });
  return figure(
    '저녁 느림의 집 안과 집 밖',
    W, 240, b,
    '저녁마다 느려지는 인터넷은 집 밖의 공용 구간이 붐비는 경우와 집 안의 와이파이가 붐비는 경우로 나뉩니다. 공유기에 유선으로 직결한 PC로 낮과 저녁에 한 번씩 재서, 유선도 저녁마다 떨어지면 집 밖, 유선은 멀쩡하고 와이파이만 느리면 집 안으로 봅니다.'
  );
}

function mistVsVapor() {
  const W = 640;
  let b = '';
  b += t(24, 24, '가습기 옆 컴퓨터 — 겁낼 것은 습기가 아니라 물방울입니다', { weight: 600, size: 12.5 });
  b += '<path d="M324 40 L324 204" stroke="' + COLOR.line + '" stroke-width="1"/>';
  // 왼쪽: 초음파식
  b += t(24, 52, '초음파식 — 찬 안개 = 미세한 물방울', { size: 9.4, weight: 700, fill: COLOR.over });
  b += rect(40, 140, 36, 46, COLOR.soft, { r: 5, stroke: COLOR.over });
  b += t(58, 200, '가습기', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
  b += '<path d="M76 98 L200 98 L200 188 L76 188" fill="none" stroke="' + COLOR.over + '" stroke-width="1.2" stroke-dasharray="4 3"/>';
  b += t(200, 92, '안개 사정권', { size: 8, weight: 600, fill: COLOR.over, anchor: 'end' });
  for (let i = 0; i <= 10; i++) {
    const x = 82 + i * 9, y = 134 - i * (10 - i) * 1.1;
    b += '<circle cx="' + x + '" cy="' + y.toFixed(1) + '" r="2.2" fill="' + COLOR.over + '" opacity="0.75"/>';
  }
  [[176, 146], [184, 158], [170, 166], [180, 176], [190, 170]].forEach(([x, y]) => {
    b += '<circle cx="' + x + '" cy="' + y + '" r="2" fill="' + COLOR.over + '" opacity="0.55"/>';
  });
  b += t(138, 182, '내려앉아 젖음', { size: 7.6, fill: COLOR.over, anchor: 'middle' });
  b += rect(236, 132, 44, 54, COLOR.soft, { r: 4, stroke: COLOR.fit });
  b += t(258, 163, '본체', { size: 8, weight: 600, fill: COLOR.fit, anchor: 'middle' });
  b += t(258, 124, '✓ 사정권 밖', { size: 8, weight: 600, fill: COLOR.fit, anchor: 'middle' });
  b += t(24, 216, '분사 방향은 컴퓨터 반대쪽 · 본체 흡기 앞은 피하기', { size: 7.8, fill: COLOR.text });
  // 오른쪽: 가열식·기화식
  b += t(340, 52, '가열식·기화식 — 수증기, 기체에 가까움', { size: 9.4, weight: 700, fill: COLOR.fit });
  b += rect(356, 140, 36, 46, COLOR.soft, { r: 5, stroke: COLOR.fit });
  b += t(374, 200, '가습기', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
  [[366, 0.75], [374, 0.55], [382, 0.35]].forEach(([x, o]) => {
    b += '<path d="M' + x + ' 136 q 6 -10 0 -20 q -6 -10 0 -20 q 6 -10 0 -20" fill="none" stroke="' + COLOR.fit + '" stroke-width="1.4" opacity="' + o + '"/>';
  });
  b += t(416, 104, '공기 중에 퍼져 사라짐', { size: 8.2, weight: 600, fill: COLOR.text });
  b += t(416, 126, '주변을 적시는 성질이 약해 여유가 큼', { size: 7.8, fill: COLOR.text });
  b += t(416, 146, '그래도 토출구 직분사는 피하는 게 원칙', { size: 7.8, fill: COLOR.text });
  b += t(340, 216, '사람에게 쾌적한 습도 = 기기에도 안전한 범위', { size: 7.8, fill: COLOR.text });
  // 아래
  b += rect(24, 228, 592, 24, COLOR.soft, { r: 5, stroke: COLOR.line });
  b += t(36, 244, '구분법: 토출구의 하얀 김이 눈에 보이는데 차갑다면 초음파식 · 창문에 물이 맺히면 위치보다 가동을 줄일 때', { size: 7.8, fill: COLOR.text });
  return figure(
    '초음파식 안개와 가열식 수증기',
    W, 262, b,
    '초음파식 가습기가 내보내는 찬 안개는 미세한 물방울이라 가까운 표면에 내려앉아 적시므로, 컴퓨터는 안개가 닿는 범위 밖에 두고 분사 방향을 반대로 돌립니다. 가열식이나 기화식은 기체에 가까운 수증기를 내보내 여유가 크지만, 토출구를 컴퓨터에 바로 향하게 두지는 않는 것이 원칙입니다.'
  );
}

function deskTopOrUnder() {
  const W = 640;
  let b = '';
  b += t(24, 24, '본체는 책상 위인가 아래인가 — 축마다 이기는 쪽이 다릅니다', { weight: 600, size: 12.5 });
  // 왼쪽 스케치
  b += rect(40, 98, 200, 6, COLOR.line, { r: 2 });
  b += '<path d="M48 104 L48 190 M232 104 L232 190" stroke="' + COLOR.mute + '" stroke-width="2"/>';
  b += '<path d="M24 190 L260 190" stroke="' + COLOR.mute + '" stroke-width="1.4"/>';
  b += rect(128, 60, 64, 34, COLOR.soft, { r: 3, stroke: COLOR.mute });
  b += '<path d="M160 94 L160 98" stroke="' + COLOR.mute + '" stroke-width="2"/>';
  b += rect(62, 56, 34, 42, COLOR.soft, { r: 3, stroke: COLOR.fit });
  b += t(79, 50, '위', { size: 9, weight: 700, fill: COLOR.fit, anchor: 'middle' });
  b += rect(180, 140, 34, 50, COLOR.soft, { r: 3, stroke: COLOR.accent });
  b += t(197, 134, '아래', { size: 9, weight: 700, fill: COLOR.accent, anchor: 'middle' });
  [[70, 186], [86, 187], [104, 185], [122, 187], [140, 186], [158, 187], [226, 186], [244, 187]].forEach(([x, y]) => {
    b += '<circle cx="' + x + '" cy="' + y + '" r="1.6" fill="' + COLOR.mute + '"/>';
  });
  b += t(110, 178, '바닥 = 먼지의 1층', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
  // 오른쪽 점수판
  const cU = 474, cD = 566;
  b += t(296, 54, '내게 아까운 것', { size: 8.4, weight: 600, fill: COLOR.mute });
  b += t(cU, 54, '위', { size: 9, weight: 700, fill: COLOR.fit, anchor: 'middle' });
  b += t(cD, 54, '아래', { size: 9, weight: 700, fill: COLOR.accent, anchor: 'middle' });
  const rows = [
    ['먼지 (청소 주기)', 'U'],
    ['소음 (귀의 평화)', 'D'],
    ['무선 (동글·블루투스)', 'U'],
    ['책상 공간', 'D'],
    ['발열', 'X'],
  ];
  rows.forEach((r, i) => {
    const y = 66 + i * 28;
    b += '<path d="M290 ' + (y + 26) + ' L616 ' + (y + 26) + '" stroke="' + COLOR.line + '" stroke-width="1"/>';
    b += t(296, y + 17, r[0], { size: 8.8, weight: 600, fill: COLOR.text });
    if (r[1] === 'X') {
      b += rect(cU - 40, y + 5, cD - cU + 80, 16, COLOR.soft, { r: 8, stroke: COLOR.line });
      b += t((cU + cD) / 2, y + 16.5, '무승부 — 막힘만 피하면 됨', { size: 7.8, fill: COLOR.mute, anchor: 'middle' });
    } else {
      const c = r[1] === 'U' ? cU : cD, col = r[1] === 'U' ? COLOR.fit : COLOR.accent;
      b += rect(c - 26, y + 5, 52, 16, col, { r: 8 });
      b += t(c, y + 16.5, '유리', { size: 8, weight: 700, fill: '#fff', anchor: 'middle' });
    }
  });
  b += t(24, 218, '정답은 없음 — 내게 제일 아까운 축 하나로 고르면 됩니다', { size: 8.4, weight: 600, fill: COLOR.mute });
  return figure(
    '책상 위와 아래의 축별 승패',
    W, 232, b,
    '본체를 책상 위에 두면 먼지와 무선 연결에서 유리하고, 책상 아래에 두면 소음과 책상 공간에서 유리합니다. 발열은 어느 쪽이든 흡기와 배기가 막히지 않으면 차이가 없어서, 자신에게 가장 아까운 축 하나를 기준으로 고르면 됩니다.'
  );
}

function routerThreeLimits() {
  const W = 640;
  let b = '';
  b += t(24, 24, '공유기 기기 수의 한계는 셋 — 대수가 아니라 동시 통신량이 정합니다', { weight: 600, size: 12.5 });
  const cards = [
    ['① 최대 접속 수', '문 앞 명단의 한계', '새 기기만 연결 거부', '안 쓰는 기기 정리', COLOR.mute],
    ['② 처리 체급', '공유기 두뇌(칩·램)의 한계', '전체 느림 · 주기적으로 뻗음', '재부팅은 진통제, 근본은 체급', COLOR.over],
    ['③ 전파 혼잡', '같은 도로를 나눠 쓰는 한계', '동시에 쓸 때만 느림', '유선·5GHz로 나눠 태우기', COLOR.fit],
  ];
  cards.forEach((c, i) => {
    const x = 24 + i * 202;
    b += rect(x, 40, 188, 104, COLOR.soft, { r: 6, stroke: c[4] });
    b += t(x + 12, 60, c[0], { size: 9.6, weight: 700, fill: c[4] });
    b += t(x + 12, 76, c[1], { size: 7.8, fill: COLOR.mute });
    b += t(x + 12, 100, '증상 ' + c[2], { size: 8, weight: 600, fill: COLOR.text });
    b += t(x + 12, 122, '처방 ' + c[3], { size: 8, fill: COLOR.text });
  });
  // 아래: 잠든 30대 vs 활발한 10대
  b += t(24, 172, '잠든 30대', { size: 9, weight: 700, fill: COLOR.fit });
  for (let i = 0; i < 30; i++) {
    const x = 30 + (i % 15) * 16, y = 188 + Math.floor(i / 15) * 16;
    const on = i === 4 || i === 18 || i === 26;
    b += '<circle cx="' + x + '" cy="' + y + '" r="4" fill="' + (on ? COLOR.fit : 'none') + '" stroke="' + COLOR.fit + '" stroke-width="1"/>';
  }
  b += t(24, 232, '대부분 대기 상태 — 도로를 거의 안 씀 → 가볍습니다', { size: 7.8, fill: COLOR.text });
  b += t(340, 172, '동시에 통신하는 10대', { size: 9, weight: 700, fill: COLOR.over });
  for (let i = 0; i < 10; i++) {
    const x = 350 + (i % 10) * 26, y = 196;
    b += '<circle cx="' + x + '" cy="' + y + '" r="7" fill="' + COLOR.over + '"/>';
  }
  b += t(340, 232, '영상·게임·회의가 겹침 → 10대여도 무겁습니다', { size: 7.8, fill: COLOR.text });
  return figure(
    '공유기 한계 세 가지',
    W, 246, b,
    '공유기의 한계는 최대 접속 수, 처리 체급, 전파 혼잡 세 가지로 나뉩니다. 접속 수에 닿으면 새 기기만 연결이 안 되고, 체급이 모자라면 전체가 느려지거나 뻗으며, 전파가 붐비면 동시에 쓸 때만 느려집니다. 대기 상태인 기기 30대보다 동시에 영상과 게임을 하는 10대가 더 무겁습니다.'
  );
}

function clamshellAirflow() {
  const W = 640;
  let b = '';
  b += t(24, 24, '덮개를 닫으면 열길이 어떻게 바뀌나 — 눕힘과 세움의 차이', { weight: 600, size: 12.5 });
  const up = (x, y1, y2, c) => '<path d="M' + x + ' ' + y1 + ' L' + x + ' ' + y2 + ' M' + (x - 3) + ' ' + (y2 + 4) + ' L' + x + ' ' + y2 + ' L' + (x + 3) + ' ' + (y2 + 4) + '" fill="none" stroke="' + c + '" stroke-width="1.4"/>';
  const right = (x1, x2, y, c) => '<path d="M' + x1 + ' ' + y + ' L' + x2 + ' ' + y + ' M' + (x2 - 4) + ' ' + (y - 3) + ' L' + x2 + ' ' + y + ' L' + (x2 - 4) + ' ' + (y + 3) + '" fill="none" stroke="' + c + '" stroke-width="1.4"/>';
  const panels = [
    ['열고 사용 — 기본', '바닥 흡기 → 힌지 배기 + 키보드 면', COLOR.fit],
    ['닫고 눕힘 — 부하에 따라', '가벼운 작업은 대개 OK · 고부하는 열고', COLOR.over],
    ['수직 거치대 — 절충', '닫아도 양면이 공기에 노출', COLOR.fit],
  ];
  panels.forEach((p, i) => {
    const x = 24 + i * 202;
    b += rect(x, 40, 188, 164, COLOR.soft, { r: 6, stroke: COLOR.line });
    if (i < 2) {
      b += rect(x + 30, 130, 120, 10, COLOR.line, { r: 2, stroke: COLOR.mute });
      b += up(x + 60, 158, 144, COLOR.fit) + up(x + 100, 158, 144, COLOR.fit);
      b += right(x + 152, x + 176, 135, COLOR.over);
    }
    if (i === 0) {
      b += '<path d="M' + (x + 150) + ' 130 L' + (x + 172) + ' 70" stroke="' + COLOR.mute + '" stroke-width="3" stroke-linecap="round"/>';
      b += up(x + 80, 124, 108, COLOR.mute) + up(x + 112, 124, 108, COLOR.mute);
    }
    if (i === 1) {
      b += rect(x + 30, 123, 120, 7, COLOR.soft, { r: 2, stroke: COLOR.over });
      b += t(x + 90, 114, '키보드 면 덮임 · 열이 갇힘', { size: 7.6, weight: 600, fill: COLOR.over, anchor: 'middle' });
    }
    if (i === 2) {
      b += rect(x + 64, 148, 60, 5, COLOR.mute, { r: 2 });
      b += rect(x + 86, 70, 8, 78, COLOR.line, { r: 2, stroke: COLOR.mute });
      b += rect(x + 94, 70, 8, 78, COLOR.line, { r: 2, stroke: COLOR.mute });
      b += up(x + 72, 140, 88, COLOR.fit) + up(x + 116, 140, 88, COLOR.fit);
    }
    b += t(x + 10, 182, p[0], { size: 9, weight: 700, fill: p[2] });
    b += t(x + 10, 198, p[1], { size: 7.6, fill: COLOR.text });
  });
  b += rect(24, 214, 592, 24, COLOR.soft, { r: 5, stroke: COLOR.line });
  b += t(36, 230, '확인법: 닫은 채 부하를 건 뒤 스로틀링(성능 깎임)이 오는지 보기 · 열길 설계는 제품에 따라 다릅니다', { size: 7.8, fill: COLOR.text });
  return figure(
    '노트북 덮개를 닫을 때의 열길',
    W, 248, b,
    '노트북은 대개 바닥으로 공기를 빨아들이고 힌지 쪽으로 내보내며, 키보드 면도 열을 흘리는 통로 일부입니다. 덮개를 닫고 눕히면 키보드 면이 덮여 열이 갇히기 쉬워 고부하에서 불리하고, 수직 거치대에 세우면 닫아도 양면이 공기에 노출되어 절충이 됩니다.'
  );
}

function ramTwoLanes() {
  const W = 640;
  let b = '';
  b += t(24, 24, '같은 32GB, 길의 수가 다릅니다 — 두 장은 길 둘, 한 장은 길 하나', { weight: 600, size: 12.5 });
  const panel = (x, two) => {
    let o = '';
    const c = two ? COLOR.fit : COLOR.accent;
    o += rect(x, 40, 290, 128, COLOR.soft, { r: 6, stroke: COLOR.line });
    o += t(x + 12, 60, two ? '16GB × 2 — 길 두 개' : '32GB × 1 — 길 하나', { size: 9.6, weight: 700, fill: c });
    o += rect(x + 16, 78, 64, 56, COLOR.soft, { r: 4, stroke: COLOR.mute });
    o += t(x + 48, 110, 'CPU', { size: 9, weight: 700, fill: COLOR.text, anchor: 'middle' });
    // A 채널
    o += '<path d="M' + (x + 80) + ' 92 L' + (x + 196) + ' 92" stroke="' + c + '" stroke-width="5"/>';
    o += t(x + 138, 86, 'A 채널', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
    o += rect(x + 198, 84, 76, 16, c, { r: 3 });
    o += t(x + 236, 96, two ? '16GB' : '32GB', { size: 8.4, weight: 700, fill: '#fff', anchor: 'middle' });
    // B 채널
    if (two) {
      o += '<path d="M' + (x + 80) + ' 120 L' + (x + 196) + ' 120" stroke="' + c + '" stroke-width="5"/>';
      o += rect(x + 198, 112, 76, 16, c, { r: 3 });
      o += t(x + 236, 124, '16GB', { size: 8.4, weight: 700, fill: '#fff', anchor: 'middle' });
    } else {
      o += '<path d="M' + (x + 80) + ' 120 L' + (x + 196) + ' 120" stroke="' + COLOR.line + '" stroke-width="2" stroke-dasharray="5 4"/>';
      o += rect(x + 198, 112, 76, 16, 'none', { r: 3, stroke: COLOR.mute });
      o += t(x + 236, 124, '빈 슬롯', { size: 8, fill: COLOR.mute, anchor: 'middle' });
    }
    o += t(x + 138, 114, 'B 채널', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
    o += t(x + 12, 156, two ? '대역폭 2배(듀얼 채널) — 지금 빠름' : '지금은 절반 대역폭 · 빈 슬롯은 나중의 증설 자리', { size: 8, weight: 600, fill: COLOR.text });
    return o;
  };
  b += panel(24, true) + panel(326, false);
  b += t(24, 192, '차이가 체감되는 곳:', { size: 8.4, weight: 700, fill: COLOR.text });
  b += t(130, 192, '일반 작업 — 작음', { size: 8.2, fill: COLOR.mute });
  b += t(250, 192, '내장그래픽 — 큼', { size: 8.2, weight: 600, fill: COLOR.over });
  b += t(366, 192, 'CPU로 돌리는 로컬 LLM — 큼', { size: 8.2, weight: 600, fill: COLOR.over });
  return figure(
    '두 장과 한 장의 채널 차이',
    W, 206, b,
    '16GB 두 장을 규정 슬롯에 꽂으면 CPU와 램 사이의 길이 둘인 듀얼 채널이 되어 대역폭이 두 배가 됩니다. 32GB 한 장은 길 하나만 써서 지금은 대역폭이 절반이지만, 빈 슬롯을 나중 증설 자리로 남깁니다. 차이는 일반 작업에서는 작고, 내장그래픽과 CPU로 돌리는 로컬 LLM에서 큽니다.'
  );
}

function ssdLabelVsWindows() {
  const W = 640;
  let b = '';
  b += t(24, 24, '1TB가 931GB로 보이는 이유 — 같은 바이트를 다른 자로 잽니다', { weight: 600, size: 12.5 });
  const x0 = 150, full = 440;
  b += t(x0 - 10, 62, '상자(제조사)', { size: 9, weight: 700, fill: COLOR.text, anchor: 'end' });
  b += rect(x0, 48, full, 20, COLOR.fit, { r: 3 });
  b += t(x0 + full / 2, 62, '1,000,000,000,000 바이트 ÷ 1000³ = 1000GB', { size: 8.4, weight: 700, fill: '#fff', anchor: 'middle' });
  b += t(x0 - 10, 96, '윈도우', { size: 9, weight: 700, fill: COLOR.text, anchor: 'end' });
  b += rect(x0, 82, full, 20, COLOR.accent, { r: 3 });
  b += t(x0 + full / 2, 96, '같은 바이트 ÷ 1024³ = 약 931GB', { size: 8.4, weight: 700, fill: '#fff', anchor: 'middle' });
  b += t(x0, 120, '막대 길이가 같은 이유: 사라진 공간이 아니라 자의 눈금이 다른 것', { size: 8, fill: COLOR.mute });
  // 표
  const rows = [['500GB', '약 465GB'], ['1TB', '약 931GB'], ['2TB', '약 1862GB'], ['4TB', '약 3725GB']];
  b += t(24, 146, '상자 표기', { size: 8.4, weight: 700, fill: COLOR.mute });
  b += t(24, 164, '윈도우 표시', { size: 8.4, weight: 700, fill: COLOR.mute });
  rows.forEach((r, i) => {
    const x = 150 + i * 116;
    b += t(x, 146, r[0], { size: 9, weight: 700, fill: COLOR.fit });
    b += t(x, 164, r[1], { size: 9, weight: 700, fill: COLOR.accent });
  });
  b += rect(24, 180, 592, 24, COLOR.soft, { r: 5, stroke: COLOR.line });
  b += t(36, 196, '여기서 조금 더 줄어드는 건 정상 · 복구·부팅용 숨은 파티션이 몇 GB를 씀 · 크게 모자라면 디스크 관리에서 할당 안 된 공간 확인', { size: 7.6, fill: COLOR.text });
  return figure(
    '상자 용량과 윈도우 표시',
    W, 214, b,
    '제조사는 1TB를 1000의 세제곱 단위로 나눈 10진수로 표기하고, 윈도우는 같은 바이트를 1024의 세제곱으로 나눠 표시해서 1TB가 약 931GB로 보입니다. 용량이 사라진 것이 아니라 단위가 다른 것이고, 복구용 숨은 파티션이 몇 GB를 더 차지합니다.'
  );
}

function usbcHubChain() {
  const W = 640;
  let b = '';
  b += t(24, 24, '노트북 → 허브 → 모니터 — 사슬의 고리마다 확인할 것이 하나씩', { weight: 600, size: 12.5 });
  const arrowR = (x1, x2, y) => '<path d="M' + x1 + ' ' + y + ' L' + x2 + ' ' + y + ' M' + (x2 - 5) + ' ' + (y - 4) + ' L' + x2 + ' ' + y + ' L' + (x2 - 5) + ' ' + (y + 4) + '" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.4"/>';
  const nodes = [
    ['노트북 USB-C 포트', ['화면 내보내는 포트인가', 'DP·번개 표시 확인']],
    ['허브·독', ['방식이 무엇인가', 'MST·DisplayLink·썬더볼트']],
    ['케이블', ['해상도·주사율을', '감당하는 규격인가']],
    ['모니터', ['입력 소스가', '그 단자로 잡혔나']],
  ];
  nodes.forEach((n, i) => {
    const x = 24 + i * 152;
    b += rect(x, 44, 132, 30, COLOR.soft, { r: 5, stroke: i === 1 ? COLOR.accent : COLOR.mute });
    b += t(x + 66, 63, n[0], { size: 8.8, weight: 700, fill: i === 1 ? COLOR.accent : COLOR.text, anchor: 'middle' });
    if (i < 3) b += arrowR(x + 134, x + 150, 59);
    b += t(x + 4, 94, n[1][0], { size: 8, weight: 600, fill: COLOR.text });
    b += t(x + 4, 110, n[1][1], { size: 7.6, fill: COLOR.mute });
  });
  b += rect(24, 128, 592, 62, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 146, '깜빡이거나 꺼졌다 켜지면 — 고리를 하나씩 빼서 비교', { size: 9, weight: 700, fill: COLOR.over });
  b += t(36, 164, '① 허브 빼고 노트북에 직결 → 멀쩡하면 허브 쪽   ② 케이블만 바꿔 보기 → 규격·접촉 쪽', { size: 8, fill: COLOR.text });
  b += t(36, 180, '③ 둘 다 아니면 그래픽 드라이버 갱신 · 다른 노트북·모니터에서 재현되는지 확인', { size: 8, fill: COLOR.text });
  return figure(
    'USB-C 허브 연결의 고리',
    W, 202, b,
    '노트북 USB-C로 모니터를 연결하는 경로는 노트북 포트, 허브나 독, 케이블, 모니터 네 고리로 이어지고, 고리마다 확인할 것이 하나씩 있습니다. 화면이 깜빡이거나 꺼졌다 켜지면 허브를 빼고 직결해 보고, 케이블만 바꿔 보는 식으로 고리를 하나씩 빼서 비교합니다.'
  );
}

function speedUnitsGates() {
  const W = 640;
  let b = '';
  b += t(24, 24, '다운로드 속도 읽는 법 — 먼저 ÷ 8, 그다음 제일 좁은 관문', { weight: 600, size: 12.5 });
  // 위: 단위 환산
  b += rect(24, 40, 190, 34, COLOR.soft, { r: 5, stroke: COLOR.mute });
  b += t(119, 55, '통신사 500메가', { size: 9, weight: 700, fill: COLOR.text, anchor: 'middle' });
  b += t(119, 68, '= 500Mbps (비트)', { size: 7.8, fill: COLOR.mute, anchor: 'middle' });
  b += t(250, 62, '÷ 8', { size: 13, weight: 700, fill: COLOR.accent, anchor: 'middle' });
  b += rect(286, 40, 230, 34, COLOR.soft, { r: 5, stroke: COLOR.fit });
  b += t(401, 55, '62.5MB/s (바이트)', { size: 9, weight: 700, fill: COLOR.fit, anchor: 'middle' });
  b += t(401, 68, '= 다운로드 창의 만점', { size: 7.8, fill: COLOR.mute, anchor: 'middle' });
  b += t(528, 62, '60MB/s대면 정상', { size: 8, weight: 600, fill: COLOR.fit });
  // 아래: 관문 파이프
  b += t(24, 102, '진짜 느릴 때 — 속도는 경로에서 제일 좁은 관문을 따라갑니다 (예시)', { size: 8.8, weight: 700, fill: COLOR.text });
  const mid = 150;
  const segs = [['회선 500M', 34, COLOR.mute], ['공유기 포트 1G', 50, COLOR.mute], ['낡은 랜선 100M', 10, COLOR.over], ['PC 랜카드 1G', 50, COLOR.mute]];
  segs.forEach((g, i) => {
    const x = 24 + i * 120;
    b += rect(x, mid - g[1] / 2, 112, g[1], g[2] === COLOR.over ? COLOR.over : COLOR.line, { r: 2, stroke: g[2] });
    b += t(x + 56, 194, g[0], { size: 8, weight: g[2] === COLOR.over ? 700 : 600, fill: g[2] === COLOR.over ? COLOR.over : COLOR.text, anchor: 'middle' });
  });
  b += t(508, 140, '결과', { size: 8.4, weight: 700, fill: COLOR.over });
  b += t(508, 156, '100Mbps ÷ 8', { size: 8.4, fill: COLOR.text });
  b += t(508, 172, '≈ 12.5MB/s', { size: 9, weight: 700, fill: COLOR.over });
  return figure(
    '속도 단위와 관문',
    W, 206, b,
    '통신사의 500메가는 초당 비트 단위라 8로 나누면 초당 62.5MB가 다운로드 창의 만점입니다. 환산해도 한참 모자라면 경로에서 가장 좁은 관문이 속도를 정하는데, 예를 들어 낡은 랜선이 100Mbps에 묶여 있으면 회선과 공유기가 빨라도 초당 12.5MB 언저리에 머뭅니다.'
  );
}

function dedicatedVsShared() {
  const W = 640;
  let b = '';
  b += t(24, 24, '작업 관리자의 GPU 메모리 두 줄 — 전용은 카드 몫, 공유는 빌릴 수 있는 한도', { weight: 600, size: 12.5 });
  const x0 = 140, sc = 26; // px per GB
  // 전용
  b += t(x0 - 10, 62, '전용 GPU 메모리', { size: 9, weight: 700, fill: COLOR.text, anchor: 'end' });
  b += rect(x0, 48, 8 * sc, 20, COLOR.fit, { r: 3 });
  b += t(x0 + 4 * sc, 62, '그래픽카드의 VRAM 8GB', { size: 8.4, weight: 700, fill: '#fff', anchor: 'middle' });
  b += t(x0 + 8 * sc + 8, 62, '빠름 · 모델은 여기 다 들어가야 제 속도', { size: 8, fill: COLOR.fit });
  // 램
  b += t(x0 - 10, 110, '시스템 램', { size: 9, weight: 700, fill: COLOR.text, anchor: 'end' });
  b += rect(x0, 96, 16 * sc, 20, COLOR.line, { r: 3, stroke: COLOR.mute });
  b += t(x0 + 8, 110, '16GB', { size: 8.4, weight: 700, fill: COLOR.text });
  b += '<path d="M' + (x0 + 8 * sc) + ' 90 L' + (x0 + 16 * sc) + ' 90 L' + (x0 + 16 * sc) + ' 122 L' + (x0 + 8 * sc) + ' 122 Z" fill="none" stroke="' + COLOR.accent + '" stroke-width="1.6" stroke-dasharray="5 3"/>';
  b += t(x0 + 12 * sc, 110, '공유 GPU 메모리 한도 ≈ 램의 절반', { size: 8.2, weight: 700, fill: COLOR.accent, anchor: 'middle' });
  b += t(x0 + 12 * sc, 138, '미리 떼어 둔 게 아니라 VRAM이 넘칠 때 빌리는 한도', { size: 7.8, fill: COLOR.accent, anchor: 'middle' });
  // 아래
  b += rect(24, 152, 592, 42, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 169, '평소에는 다른 프로그램이 그 램을 그대로 씀 → "램을 뺏겼다"가 아님', { size: 8.2, fill: COLOR.text });
  b += t(36, 185, '공유 쪽 사용량이 오르기 시작하면 VRAM이 넘친 신호 → 로컬 LLM은 그 순간부터 크게 느려짐', { size: 8.2, weight: 600, fill: COLOR.over });
  return figure(
    '전용 GPU 메모리와 공유 GPU 메모리',
    W, 204, b,
    '작업 관리자의 전용 GPU 메모리는 그래픽카드에 달린 VRAM이고, 공유 GPU 메모리는 VRAM이 모자랄 때 시스템 램에서 빌려 쓸 수 있는 한도로 보통 램의 절반 정도로 표시됩니다. 미리 떼어 둔 공간이 아니라 평소에는 다른 프로그램이 쓰며, 공유 쪽 사용량이 오르면 VRAM이 넘쳤다는 신호라 로컬 LLM은 크게 느려집니다.'
  );
}

function batteryHours60wh() {
  const W = 640;
  let b = '';
  b += t(24, 24, '60Wh 배터리는 몇 시간 가나 — Wh ÷ 그 작업의 소비 전력', { weight: 600, size: 12.5 });
  const x0 = 196, sc = 62; // px per hour
  b += t(x0, 46, '0', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
  [1, 2, 3, 4, 5, 6].forEach((h) => {
    b += '<path d="M' + (x0 + h * sc) + ' 52 L' + (x0 + h * sc) + ' 172" stroke="' + COLOR.line + '" stroke-width="1"/>';
    b += t(x0 + h * sc, 46, h + '시간', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
  });
  const rows = [
    ['문서·코드 편집 (10~15W)', 4, 6, '4~6시간', COLOR.fit],
    ['브라우저 + 개발 서버 (15~25W)', 2.4, 4, '약 2.5~4시간', COLOR.fit],
    ['빌드를 자주 (30~50W)', 1.2, 2, '1.2~2시간', COLOR.accent],
    ['로컬 LLM·전용 GPU (80W+)', 0, 0.75, '45분 미만', COLOR.over],
  ];
  rows.forEach((r, i) => {
    const y = 60 + i * 28;
    b += t(x0 - 8, y + 13, r[0], { size: 8.2, weight: 600, fill: COLOR.text, anchor: 'end' });
    b += rect(x0, y + 2, r[1] * sc, 16, COLOR.line, { r: 2 });
    b += rect(x0 + r[1] * sc, y + 2, (r[2] - r[1]) * sc, 16, r[4], { r: 2 });
    b += t(x0 + r[2] * sc + 6, y + 14, r[3], { size: 8.2, weight: 700, fill: r[4] });
  });
  b += t(x0, 190, '진한 구간 = 작업에 따른 범위 · 화면 밝기·백그라운드·외부 장치가 더해지면 왼쪽으로 줄어듭니다', { size: 7.8, fill: COLOR.mute });
  return figure(
    '60Wh 배터리의 작업별 시간',
    W, 200, b,
    '배터리 시간은 와트시를 그 작업의 소비 전력으로 나눈 값이라, 같은 60Wh라도 문서 편집은 4~6시간, 브라우저와 개발 서버는 약 2.5~4시간, 잦은 빌드는 1.2~2시간, 전용 그래픽카드로 돌리는 로컬 LLM은 45분 미만으로 크게 달라집니다.'
  );
}

function screenLineWhere() {
  const W = 640;
  let b = '';
  b += t(24, 24, '화면에 줄이 생기면 — 어디서 생긴 줄인지 두 번의 시험으로 가릅니다', { weight: 600, size: 12.5 });
  const arrowR = (x1, x2, y) => '<path d="M' + x1 + ' ' + y + ' L' + x2 + ' ' + y + ' M' + (x2 - 5) + ' ' + (y - 4) + ' L' + x2 + ' ' + y + ' L' + (x2 - 5) + ' ' + (y + 4) + '" fill="none" stroke="' + COLOR.mute + '" stroke-width="1.4"/>';
  const rows = [
    ['스크린샷에도 줄이 찍힌다', '그래픽카드·드라이버', '신호를 만들기 전에 생긴 줄 → 드라이버 갱신, 다른 출력 단자', COLOR.accent],
    ['스크린샷엔 없고, 케이블을 만지거나 바꾸면 달라진다', '케이블·단자', '다른 케이블·다른 포트로 맞바꾸기', COLOR.fit],
    ['스크린샷엔 없고, 케이블을 바꿔도 같은 자리', '모니터 패널', '모니터 자체 메뉴 위로도 줄이 지나가면 확정', COLOR.over],
  ];
  rows.forEach((r, i) => {
    const y = 44 + i * 50;
    b += rect(24, y, 258, 40, COLOR.soft, { r: 5, stroke: COLOR.line });
    b += t(36, y + 24, r[0], { size: 8.4, weight: 600, fill: COLOR.text });
    b += arrowR(286, 310, y + 20);
    b += rect(314, y, 302, 40, COLOR.soft, { r: 5, stroke: r[3] });
    b += t(326, y + 17, r[1], { size: 9.2, weight: 700, fill: r[3] });
    b += t(326, y + 32, r[2], { size: 7.8, fill: COLOR.text });
  });
  b += t(24, 210, '스크린샷은 컴퓨터 안의 그림을 찍습니다 — 거기 없으면 줄은 선이나 모니터에서 생긴 것', { size: 8, fill: COLOR.mute });
  return figure(
    '화면 줄의 출처 가르기',
    W, 220, b,
    '화면에 줄이 생기면 먼저 스크린샷을 찍어 봅니다. 스크린샷에도 줄이 있으면 그래픽카드나 드라이버 쪽이고, 스크린샷에는 없는데 케이블을 만지거나 바꾸면 달라지면 케이블과 단자 쪽, 케이블을 바꿔도 같은 자리에 남고 모니터 자체 메뉴 위로도 지나가면 모니터 패널 쪽입니다.'
  );
}

function alwaysOnDecide() {
  const W = 640;
  let b = '';
  b += t(24, 24, '24시간 켜둘까 — 수명이 아니라 켜둠이 일을 하는지로 정합니다', { weight: 600, size: 12.5 });
  const line = (x1, y1, x2, y2) => '<path d="M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 + '" stroke="' + COLOR.mute + '" stroke-width="1.4" fill="none"/>';
  b += rect(220, 40, 200, 32, COLOR.soft, { r: 6, stroke: COLOR.accent });
  b += t(320, 61, '켜둔 동안 일을 하나?', { size: 9.6, weight: 700, fill: COLOR.accent, anchor: 'middle' });
  b += line(270, 72, 160, 96) + line(370, 72, 480, 96);
  b += t(186, 82, '예', { size: 8.6, weight: 700, fill: COLOR.fit, anchor: 'middle' });
  b += t(462, 82, '아니오', { size: 8.6, weight: 700, fill: COLOR.mute, anchor: 'middle' });
  // 왼쪽
  b += rect(24, 98, 286, 88, COLOR.soft, { r: 6, stroke: COLOR.fit });
  b += t(36, 118, '켜두기 — 서버·원격 접속·밤샘 다운로드', { size: 9, weight: 700, fill: COLOR.fit });
  b += t(36, 140, '관리 목록: 통풍 · 먼지 청소 · 정전 대비', { size: 8.2, fill: COLOR.text });
  b += t(36, 158, '절전이 일을 끊지 않게 설정 확인', { size: 8.2, fill: COLOR.text });
  b += t(36, 176, '관리되면 수명을 좌우할 크기 아님', { size: 7.8, fill: COLOR.mute });
  // 오른쪽
  b += rect(330, 98, 286, 88, COLOR.soft, { r: 6, stroke: COLOR.mute });
  b += t(342, 118, '끄거나 절전', { size: 9, weight: 700, fill: COLOR.text });
  b += t(342, 140, '이득은 수명이 아니라 전기 · 소음 · 발열', { size: 8.2, fill: COLOR.text });
  b += t(342, 158, '자주 껐다 켜도 해롭다고 못 박을 수 없음', { size: 8.2, fill: COLOR.text });
  b += t(342, 176, '잠깐 자리 비움이면 절전이 중간값', { size: 7.8, fill: COLOR.mute });
  b += t(24, 206, '켜둠(열 누적)과 껐다 켬(온도 변화) 둘 다 스트레스지만, 관리되면 어느 쪽도 결정적이지 않습니다', { size: 7.8, fill: COLOR.mute });
  return figure(
    '켜둘지 끌지 정하는 질문',
    W, 216, b,
    '컴퓨터를 24시간 켜둘지는 수명이 아니라 켜둔 동안 일을 하는지로 정합니다. 서버나 원격 접속, 밤샘 다운로드처럼 일을 하면 켜두고 통풍, 먼지, 정전 대비를 관리하며, 일을 하지 않으면 끄거나 절전으로 두는데 그 이득은 수명보다 전기와 소음, 발열입니다.'
  );
}

function armLoadWindow() {
  const W = 640;
  let b = '';
  b += t(24, 24, '모니터암 하중 범위 — 넘쳐도, 모자라도, 끝에 딱 붙어도 탈이 납니다', { weight: 600, size: 12.5 });
  const x0 = 60, sc = 44; // px per kg, 0~12kg
  const X = (kg) => x0 + kg * sc;
  // 축
  b += '<path d="M' + X(0) + ' 112 L' + X(12) + ' 112" stroke="' + COLOR.mute + '" stroke-width="1"/>';
  [0, 2, 4, 6, 8, 10, 12].forEach((k) => { b += t(X(k), 126, k + 'kg', { size: 7.6, fill: COLOR.mute, anchor: 'middle' }); });
  // 예시 암 범위 2~9kg
  b += rect(X(0), 84, X(2) - X(0), 24, COLOR.soft, { r: 3, stroke: COLOR.accent });
  b += t((X(0) + X(2)) / 2, 100, '튀어 오름', { size: 8, weight: 700, fill: COLOR.accent, anchor: 'middle' });
  b += rect(X(2), 84, X(8) - X(2), 24, COLOR.fit, { r: 3 });
  b += t((X(2) + X(8)) / 2, 100, '정상 — 범위 안에 여유', { size: 8.4, weight: 700, fill: '#fff', anchor: 'middle' });
  b += rect(X(8), 84, X(9) - X(8), 24, COLOR.soft, { r: 3, stroke: COLOR.over });
  b += t((X(8) + X(9)) / 2, 78, '처짐', { size: 8, weight: 700, fill: COLOR.over, anchor: 'middle' });
  b += rect(X(9), 84, X(12) - X(9), 24, COLOR.over, { r: 3 });
  b += t((X(9) + X(12)) / 2, 100, '내려앉음', { size: 8.4, weight: 700, fill: '#fff', anchor: 'middle' });
  b += t(X(0), 58, '예시: 하중 범위 2~9kg 짜리 암 (실제 범위는 제품 표기 확인)', { size: 8.2, weight: 600, fill: COLOR.text });
  // 모니터 무게
  const mons = [['24인치', 3, 4], ['27인치', 4, 7], ['32인치', 6, 10]];
  mons.forEach((m, i) => {
    const y = 144 + i * 20;
    b += t(x0 - 8, y + 10, m[0], { size: 8, weight: 600, fill: COLOR.text, anchor: 'end' });
    b += rect(X(m[1]), y + 2, X(m[2]) - X(m[1]), 10, COLOR.line, { r: 2, stroke: COLOR.mute });
    b += t(X(m[2]) + 6, y + 11, m[1] + '~' + m[2] + 'kg (스탠드 제외)', { size: 7.6, fill: COLOR.mute });
  });
  b += t(24, 214, '내 모니터 무게가 범위 가운데쯤 오는 암이 오래 갑니다 — 32인치는 상한이 높은 제품으로', { size: 8, fill: COLOR.text });
  return figure(
    '모니터암 하중 범위',
    W, 224, b,
    '가스 스프링 모니터암은 하중 범위 안에서만 제자리를 지킵니다. 모니터가 범위보다 가벼우면 위로 튀어 오르고, 상한에 딱 맞으면 시간이 지나며 처지며, 상한을 넘으면 내려앉습니다. 24인치는 대략 3~4kg, 27인치는 4~7kg, 32인치는 6~10kg이라 무게가 범위 가운데에 오는 암을 고르는 것이 좋습니다.'
  );
}

function modelLoadExternal() {
  const W = 640;
  let b = '';
  b += t(24, 24, '외장 SSD에 둔 모델 — 느려지는 건 처음 읽어 올리는 몇 초~몇십 초뿐', { weight: 600, size: 12.5 });
  const x0 = 150, sc = 10.5; // px per second
  const groups = [
    ['7~8B (4.7GB)', [['내장 NVMe', 0.7, '약 0.7초', COLOR.fit], ['외장 10Gbps', 5, '약 5초', COLOR.accent], ['외장 5Gbps', 9, '약 9초', COLOR.mute]]],
    ['32B (20GB)', [['내장 NVMe', 2.9, '약 2.9초', COLOR.fit], ['외장 10Gbps', 20, '약 20초', COLOR.accent], ['외장 5Gbps', 40, '약 40초', COLOR.mute]]],
  ];
  let y = 44;
  groups.forEach((g) => {
    b += t(24, y + 12, g[0], { size: 9, weight: 700, fill: COLOR.text });
    g[1].forEach((r, i) => {
      const yy = y + 18 + i * 18;
      b += t(x0 - 8, yy + 11, r[0], { size: 8, fill: COLOR.mute, anchor: 'end' });
      b += rect(x0, yy + 2, Math.max(r[1] * sc, 3), 12, r[3], { r: 2 });
      b += t(x0 + Math.max(r[1] * sc, 3) + 6, yy + 12, r[2], { size: 8, weight: 600, fill: r[3] });
    });
    y += 82;
  });
  b += rect(24, 210, 592, 24, COLOR.soft, { r: 5, stroke: COLOR.line });
  b += t(36, 226, '모델이 VRAM에 올라간 뒤의 생성 속도는 셋 다 같음 · 로딩 시간 ≈ 파일 크기 ÷ 초당 전송량 (이론값)', { size: 7.8, fill: COLOR.text });
  return figure(
    '모델 로딩 시간 — 내장과 외장',
    W, 244, b,
    '외장 SSD에 로컬 LLM 모델을 두면 처음 읽어 올리는 시간만 늘어납니다. 4.7GB 모델은 내장 NVMe 약 0.7초, 10Gbps 외장 약 5초, 5Gbps 외장 약 9초이고, 20GB 모델은 각각 약 2.9초, 20초, 40초입니다. 모델이 VRAM에 올라간 뒤의 생성 속도는 같습니다.'
  );
}

function taskbarStuckTriage() {
  const W = 640;
  let b = '';
  b += t(24, 24, '전체화면인데 작업 표시줄이 남는다 — 위에서부터 한 줄씩', { weight: 600, size: 12.5 });
  b += t(24, 52, '지금 모습', { size: 8.6, weight: 700, fill: COLOR.mute });
  b += t(364, 52, '갈래 → 먼저 할 것', { size: 8.6, weight: 700, fill: COLOR.mute });
  const row = (y, txt, verdict, c) => rect(24, y, 330, 32, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 20, txt, { size: 8.8, weight: 700 }) + rect(364, y, 252, 32, c, { r: 4 }) + t(376, y + 20, verdict, { size: 8.8, weight: 700, fill: '#fff' });
  b += row(62, '깜빡이거나 색이 든 단추가 있음', '주의 요청 → 그 단추 한 번 누르기', COLOR.fit);
  b += row(102, '깜빡임 없음 · 어제까진 잘 사라짐', '탐색기 꼬임 → Windows 탐색기 다시 시작', COLOR.over);
  b += row(142, '브라우저 테두리·주소창이 보임', '큰 창일 뿐 → 전체화면 단추 · F11', COLOR.fit);
  b += row(182, '옆 모니터에만 남음', '정상 → 그 화면 표시 설정', COLOR.mute);
  b += t(24, 236, '탐색기를 다시 시작해도 열어 둔 프로그램은 그대로 남습니다 (파일 탐색기 창만 닫힘)', { size: 8.4, fill: COLOR.mute });
  return figure(
    '작업 표시줄이 안 사라질 때 판정',
    W, 248, b,
    '작업 표시줄에 깜빡이거나 색이 든 단추가 있으면 앱이 주의를 끄는 중이라 그 단추를 한 번 눌러 줍니다. 깜빡임이 없는데 어제까지 잘 사라졌다면 작업 관리자에서 Windows 탐색기를 다시 시작합니다. 브라우저 테두리가 보이면 전체화면이 아니라 큰 창이라 전체화면 단추나 F11을 씁니다. 옆 모니터에만 남는 작업 표시줄은 정상입니다.'
  );
}

function wheelAutoscrollSplit() {
  const W = 640;
  let b = '';
  b += t(24, 24, '휠을 눌렀더니 화면이 혼자 흐른다 — 화살표 표시가 있는지부터', { weight: 600, size: 12.5 });
  b += t(24, 52, '지금 모습', { size: 8.6, weight: 700, fill: COLOR.mute });
  b += t(364, 52, '갈래 → 먼저 할 것', { size: 8.6, weight: 700, fill: COLOR.mute });
  const row = (y, txt, verdict, c) => rect(24, y, 330, 32, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 20, txt, { size: 8.8, weight: 700 }) + rect(364, y, 252, 32, c, { r: 4 }) + t(376, y + 20, verdict, { size: 8.8, weight: 700, fill: '#fff' });
  b += row(62, '화살표 표시가 뜸 · 휠을 누른 뒤부터', '자동 스크롤 → 아무 단추나 한 번 더', COLOR.fit);
  b += row(102, '누른 적 없는데 뜸 · 탭이 닫힘·새 탭 열림', '휠 단추 헛눌림 → 다른 마우스로 확인', COLOR.over);
  b += row(142, '노트북 터치패드에서 뜸', '세 손가락 탭 → 가운데 단추 해제', COLOR.fit);
  b += row(182, '표시 없이 화면만 흐름', '다른 문제 → 눌린 키 · 휠 판정', COLOR.mute);
  b += t(24, 236, '휠을 눌렀다 떼면 켜진 채 남고, 누른 채 움직이면 떼는 순간 끝납니다', { size: 8.4, fill: COLOR.mute });
  return figure(
    '휠 클릭 자동 스크롤 판정',
    W, 248, b,
    '휠을 누른 뒤 화살표 표시가 뜨고 화면이 흐르면 자동 스크롤 기능이라 아무 마우스 단추나 한 번 더 누르면 풀립니다. 누른 적이 없는데 표시가 뜨고 탭이 닫히거나 새 탭이 열리면 휠 단추가 헛눌리는 것이라 다른 마우스로 확인합니다. 노트북 터치패드에서 뜨면 세 손가락 탭 설정을 봅니다. 표시 없이 화면만 흐르면 눌린 키나 휠 쪽의 다른 문제입니다.'
  );
}

function radeonLlmFork() {
  const W = 640;
  let b = '';
  b += t(24, 24, '라데온으로 로컬 LLM — 하드웨어 규칙은 같고, 갈리는 건 "내 카드를 도구가 지원하나"', { weight: 600, size: 12.5 });
  b += rect(24, 40, 592, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 60, '같은 것: 돌아가는 모델 크기는 VRAM이, 속도는 대역폭이 정함 — 로고와 무관', { size: 8.8, weight: 700 });
  b += t(24, 92, '내 상황은?', { size: 9.6, weight: 700, fill: COLOR.text });
  const card = (x, head, verdict, note, c) => {
    let o = rect(x, 102, 188, 30, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 12, 121, head, { size: 8.8, weight: 700 });
    o += `<path d="M${x + 94} 132 L${x + 94} 146" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 90} 141 L${x + 94} 146 L${x + 98} 141" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 150, 188, 34, c, { r: 4 });
    o += t(x + 12, 172, verdict, { size: 9.4, weight: 700, fill: '#fff' });
    o += t(x + 4, 200, note, { size: 8, fill: COLOR.mute });
    return o;
  };
  b += card(24, '이미 라데온이 있다', '시도해 보기', '드는 비용은 시간뿐', COLOR.fit);
  b += card(226, 'LLM 때문에 새로 산다', 'NVIDIA가 마찰이 적음', '성능이 아니라 손이 덜 감', COLOR.mute);
  b += card(428, '게이밍 위주 + 가끔 LLM', '라데온으로 충분', '게이밍 기준으로 고르기', COLOR.fit);
  b += rect(24, 214, 592, 28, COLOR.over, { r: 4 });
  b += t(36, 232, '확인 순서: 내 카드 VRAM → 도구 공식 문서에서 카드·운영체제 지원 → 설치 뒤 GPU 사용률', { size: 8.8, weight: 700, fill: '#fff' });
  return figure(
    'AMD 라데온 로컬 LLM 판단',
    W, 252, b,
    '돌아가는 모델 크기는 VRAM이, 속도는 메모리 대역폭이 정한다는 규칙은 제조사와 무관하게 같습니다. 갈리는 것은 실행 프로그램이 내 카드와 운영체제를 지원하느냐입니다. 이미 라데온이 있으면 시도해 보고, 로컬 LLM 때문에 새로 산다면 NVIDIA가 손이 덜 가며, 게이밍이 주 목적이면 라데온으로도 충분합니다. 확인은 내 카드 VRAM, 도구 공식 문서의 지원 목록, 설치 뒤 GPU 사용률 순서입니다.'
  );
}

function rightClickMap() {
  const W = 640;
  let b = '';
  b += t(24, 24, '윈도우 11 우클릭 메뉴 — 항목은 지워진 게 아니라 자리만 옮김', { weight: 600, size: 12.5 });
  b += t(24, 52, '안 보이는 항목은 어디로 갔나?', { size: 9.6, weight: 700, fill: COLOR.text });
  const card = (x, head, verdict, note, c) => {
    let o = rect(x, 62, 188, 30, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 12, 81, head, { size: 8.8, weight: 700 });
    o += `<path d="M${x + 94} 92 L${x + 94} 106" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 90} 101 L${x + 94} 106 L${x + 98} 101" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 110, 188, 34, c, { r: 4 });
    o += t(x + 12, 132, verdict, { size: 9.4, weight: 700, fill: '#fff' });
    o += t(x + 4, 160, note, { size: 8, fill: COLOR.mute });
    return o;
  };
  b += card(24, '복사 · 잘라내기 · 삭제', '메뉴 위·아래 아이콘 줄', '마우스를 올리면 이름이 뜸', COLOR.fit);
  b += card(226, '압축 · 프로그램 항목', '더 많은 옵션 표시 안쪽', '맨 아래 항목 → 예전 긴 메뉴', COLOR.fit);
  b += card(428, '긴 메뉴에도 없음', '자리 문제가 아님', '프로그램 재설치 · 업데이트 확인', COLOR.mute);
  b += rect(24, 180, 592, 30, COLOR.over, { r: 4 });
  b += t(36, 199, '레지스트리 없이 긴 메뉴 바로 열기: Shift 누른 채 우클릭 · 파일 고르고 Shift + F10', { size: 8.8, weight: 700, fill: '#fff' });
  b += t(24, 232, 'Ctrl + C · X · V, F2(이름 바꾸기), Delete 키는 그대로 동작', { size: 8.4, fill: COLOR.mute });
  return figure(
    '윈도우 11 우클릭 메뉴 항목 위치',
    W, 244, b,
    '윈도우 11의 짧은 우클릭 메뉴에서 복사·잘라내기·이름 바꾸기·삭제는 메뉴 위나 아래의 아이콘 줄로 옮겨졌고, 압축 같은 프로그램 항목은 맨 아래 "더 많은 옵션 표시" 안쪽의 예전 긴 메뉴에 있습니다. Shift를 누른 채 우클릭하거나 Shift+F10을 누르면 긴 메뉴가 바로 열립니다. 긴 메뉴에도 없다면 자리 문제가 아니라 항목이 빠진 것입니다.'
  );
}

function searchTypingSplit() {
  const W = 640;
  let b = '';
  b += t(24, 24, '검색창에 글자가 안 쳐진다 — 메모장에서 쳐 보면 갈래가 나뉨', { weight: 600, size: 12.5 });
  b += t(24, 52, '어디까지 안 되나', { size: 8.6, weight: 700, fill: COLOR.mute });
  b += t(364, 52, '갈래 → 먼저 할 것', { size: 8.6, weight: 700, fill: COLOR.mute });
  const row = (y, txt, verdict, c) => rect(24, y, 330, 32, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 20, txt, { size: 8.8, weight: 700 }) + rect(364, y, 252, 32, c, { r: 4 }) + t(376, y + 20, verdict, { size: 8.8, weight: 700, fill: '#fff' });
  b += row(62, '검색창만 · 메모장·설정 검색칸은 됨', '검색·탐색기 멈춤 → 작업 관리자', COLOR.fit);
  b += row(102, '검색창·설정·시작 전부 · 메모장은 됨', '입력기 빠짐 → 재로그인 · ctfmon', COLOR.fit);
  b += row(142, '글자는 들어감 · 결과가 안 나옴', '검색 색인 → 문제 해결 · 다시 만들기', COLOR.mute);
  b += row(182, '메모장에서도 안 됨', '키보드 쪽 → 연결·키 층 가르기', COLOR.over);
  b += t(24, 236, '메모장 열기: Win + R → notepad → Enter (시작 메뉴가 안 될 때)', { size: 8.4, fill: COLOR.mute });
  return figure(
    '윈도우 검색창 입력 안 됨 판정',
    W, 248, b,
    '메모장에서 글자를 쳐 보면 갈래가 나뉩니다. 검색창만 안 되고 메모장과 설정 검색칸은 되면 검색·탐색기가 멈춘 것이라 작업 관리자에서 다시 시작합니다. 검색창·설정·시작 메뉴가 전부 안 되고 메모장만 되면 입력기가 빠진 것이라 다시 로그인하거나 ctfmon을 띄웁니다. 글자는 들어가는데 결과가 안 나오면 검색 색인 쪽이고, 메모장에서도 안 되면 키보드 쪽입니다.'
  );
}

function notifMissingFlow() {
  const W = 640;
  let b = '';
  b += t(24, 24, '윈도우 알림이 안 뜬다 — Win + N으로 알림 센터부터 열고 가르기', { weight: 600, size: 12.5 });
  const q = (y, txt) => rect(24, y, 330, 36, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 22, txt, { size: 9, weight: 700 });
  const stop = (y, lab, txt, c) => `<path d="M358 ${y + 18} L376 ${y + 18}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M371 ${y + 14} L376 ${y + 18} L371 ${y + 22}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(367, y + 11, lab, { size: 8, fill: COLOR.mute, anchor: 'middle' }) + rect(382, y, 234, 36, c, { r: 4 }) + t(394, y + 22, txt, { size: 8.8, weight: 700, fill: '#fff' });
  const down = (y, lab) => `<path d="M60 ${y} L60 ${y + 14}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M56 ${y + 9} L60 ${y + 14} L64 ${y + 9}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(70, y + 11, lab, { size: 8, fill: COLOR.mute });
  b += q(44, '① 알림 센터가 열리나?');
  b += stop(44, '아니오', 'Windows 탐색기 다시 시작', COLOR.mute);
  b += down(82, '예');
  b += q(98, '② 안 뜬 알림이 알림 센터엔 쌓여 있나?');
  b += stop(98, '예', '팝업만 꺼짐 → "알림 배너 표시"', COLOR.fit);
  b += down(136, '아니오');
  b += q(152, '③ 모든 앱이 조용한가?');
  b += stop(152, '예', '방해 금지 · 자동 켜기 규칙', COLOR.over);
  b += down(190, '아니오 — 한 앱만');
  b += rect(24, 206, 592, 36, COLOR.fit, { r: 4 });
  b += t(36, 228, '그 앱의 알림 — 윈도우 쪽 앱 목록 + 앱 안의 알림 설정, 둘 다 켜져 있어야 뜸', { size: 9, weight: 700, fill: '#fff' });
  return figure(
    '윈도우 알림 안 뜸 판정 순서',
    W, 252, b,
    'Win+N으로 알림 센터를 열어 봅니다. 열리지 않으면 작업 관리자에서 Windows 탐색기를 다시 시작합니다. 열리고 안 뜬 알림이 쌓여 있으면 팝업만 꺼진 것이라 그 앱의 알림 배너 표시를 켭니다. 쌓여 있지 않고 모든 앱이 조용하면 방해 금지와 자동 켜기 규칙을, 한 앱만 조용하면 윈도우의 앱 목록과 앱 안의 알림 설정을 둘 다 확인합니다.'
  );
}

function laptopGpuVramGap() {
  const W = 640;
  let b = '';
  b += t(24, 24, '같은 이름, 다른 VRAM — 노트북 GPU는 사양표에서 용량부터 확인', { weight: 600, size: 12.5 });
  b += t(24, 52, '이름', { size: 8.6, weight: 700, fill: COLOR.mute });
  b += t(150, 52, '노트북', { size: 8.6, weight: 700, fill: COLOR.mute });
  b += t(290, 52, '데스크톱', { size: 8.6, weight: 700, fill: COLOR.mute });
  const row = (y, name, lap, desk, diff) => {
    let o = rect(24, y, 116, 26, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 17, name, { size: 9, weight: 700 });
    o += rect(150, y, 130, 26, diff ? COLOR.over : COLOR.fit, { r: 4 }) + t(162, y + 17, lap, { size: 9.4, weight: 700, fill: '#fff' });
    o += rect(290, y, 130, 26, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(302, y + 17, desk, { size: 9.4, weight: 700 });
    o += t(432, y + 17, diff ? '다름' : '같음', { size: 9, weight: 700, fill: diff ? COLOR.over : COLOR.mute });
    return o;
  };
  b += row(62, 'RTX 5090', '24GB', '32GB', true);
  b += row(94, 'RTX 5080', '16GB', '16GB', false);
  b += row(126, 'RTX 5070 Ti', '12GB', '16GB', true);
  b += row(158, 'RTX 5070', '8GB 또는 12GB', '12GB', true);
  b += row(190, 'RTX 5060', '8GB', '8GB', false);
  b += row(222, 'RTX 5050', '8GB', '8GB', false);
  b += t(24, 270, '여섯 중 셋이 다름 · RTX 5070 노트북은 8GB 구성과 12GB 구성이 둘 다 팔림 — 이름만으로는 알 수 없음', { size: 8.4, fill: COLOR.over, weight: 700 });
  return figure(
    '노트북과 데스크톱 GPU VRAM 비교',
    W, 282, b,
    '같은 이름이라도 노트북 GPU의 VRAM이 데스크톱과 다른 경우가 있습니다. RTX 5090은 노트북 24GB·데스크톱 32GB, 5070 Ti는 12GB·16GB, 5070은 노트북에 8GB 구성이 있어 데스크톱(12GB)과 다를 수 있고, 5080·5060·5050은 같습니다. 5070 노트북은 8GB 구성과 12GB 구성이 둘 다 팔리므로 제품 사양에서 직접 확인해야 합니다.'
  );
}

function snapEdgeMap() {
  const W = 640;
  let b = '';
  b += t(24, 24, '창이 화면 끝에 달라붙는다 — 고장이 아니라 윈도우 "창 맞춤", 놓는 자리가 크기를 정함', { weight: 600, size: 12.5 });
  b += t(24, 52, '제목 표시줄을 잡고 끌어서 어디에 닿았나?', { size: 9.6, weight: 700, fill: COLOR.text });
  const card = (x, head, verdict, note, c) => {
    let o = rect(x, 62, 188, 30, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 12, 81, head, { size: 8.8, weight: 700 });
    o += `<path d="M${x + 94} 92 L${x + 94} 106" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 90} 101 L${x + 94} 106 L${x + 98} 101" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 110, 188, 34, c, { r: 4 });
    o += t(x + 12, 132, verdict, { size: 9.6, weight: 700, fill: '#fff' });
    o += t(x + 4, 160, note, { size: 8, fill: COLOR.mute });
    return o;
  };
  b += card(24, '위쪽 끝', '꽉 채움 (최대화)', '되돌리기: Win + ↓ · 가운데로 끌어내기', COLOR.fit);
  b += card(226, '왼쪽·오른쪽 끝', '화면 절반', '붙인 뒤 다른 창 목록 → Esc로 닫힘', COLOR.fit);
  b += card(428, '네 모서리', '화면 4분의 1', '되돌리기: 가운데로 끌어내기', COLOR.fit);
  b += rect(24, 178, 592, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 197, '따로 끌 수 있는 도우미: 칸 나뉜 그림(레이아웃) · 옆에 맞출 창 목록 · 옆 창 크기 함께 조정', { size: 8.8, weight: 700 });
  b += rect(24, 216, 592, 28, COLOR.over, { r: 4 });
  b += t(36, 234, '끄는 곳: 설정 → 시스템 → 멀티태스킹 → 창 맞춤 (펼쳐서 거슬리는 항목만)', { size: 8.8, weight: 700, fill: '#fff' });
  return figure(
    '윈도우 창 맞춤 동작 지도',
    W, 254, b,
    '창을 끌어 화면 위쪽 끝에 닿으면 최대화, 왼쪽이나 오른쪽 끝이면 절반, 모서리면 4분의 1 크기로 붙습니다. 칸 나뉜 레이아웃 그림, 옆에 맞출 창 목록, 옆 창 크기 함께 조정은 따로 끌 수 있는 도우미이고, 설정 → 시스템 → 멀티태스킹 → 창 맞춤을 펼쳐 거슬리는 항목만 끄면 됩니다. 되돌리기는 가운데로 끌어내거나 Win+↓입니다.'
  );
}

function dockerRamLadder() {
  const W = 640;
  let b = '';
  b += t(24, 24, '도커 노트북 램 — 컨테이너를 몇 개 띄우느냐가 답', { weight: 600, size: 12.5 });
  const row = (y, txt, ram, c) => rect(24, y, 300, 30, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 19, txt, { size: 8.8, weight: 700 }) + rect(332, y, 70, 30, c, { r: 4 }) + t(367, y + 20, ram, { size: 9.6, weight: 700, fill: '#fff', anchor: 'middle' });
  b += row(44, '컨테이너 1~2개 — 웹 서버 + DB 하나', '16GB', COLOR.fit);
  b += row(80, '컨테이너 3~5개 — DB · 캐시 · 큐 · 앱', '32GB', COLOR.over);
  b += row(116, '여럿 + IDE + 브라우저 상시', '32GB+', COLOR.over);
  b += row(152, '쿠버네티스 로컬 클러스터', '32GB+', COLOR.over);
  b += rect(420, 44, 196, 138, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(432, 64, '램 말고는', { size: 9.4, weight: 700, fill: COLOR.text });
  const items = [['SSD', '1TB 권장'], ['CPU', '요즘 것이면 대개 충분'], ['그래픽카드', '도커와 무관']];
  items.forEach((it, i) => {
    const y = 88 + i * 24;
    b += t(432, y, it[0], { size: 8.8, weight: 700 });
    b += t(510, y, it[1], { size: 8.2, fill: COLOR.mute });
  });
  b += t(24, 202, '윈도우는 도커 아래의 WSL2가 램을 먼저 잡아서, 같은 16GB라도 리눅스보다 빨리 찹니다', { size: 8.4, fill: COLOR.mute });
  return figure(
    '도커 노트북 램 판정',
    W, 212, b,
    '컨테이너를 1~2개(웹 서버와 DB 하나) 띄우면 16GB로 되고, 3~5개(DB·캐시·큐·앱)면 32GB, 여러 개에 IDE와 브라우저까지 상시로 띄우거나 쿠버네티스 로컬 클러스터를 쓰면 32GB 이상이 필요합니다. 램 말고는 SSD 1TB를 권장하고, CPU는 대개 충분하며 그래픽카드는 도커와 무관합니다. 윈도우에서는 도커 아래의 WSL2가 램을 먼저 잡아 리눅스보다 빨리 찹니다.'
  );
}

function ollamaVramLadder() {
  const W = 640;
  let b = '';
  b += t(24, 24, 'VRAM별 한계선 — 전부 VRAM에 올라가는 크기가 "여유" (Q4 양자화 기준)', { weight: 600, size: 12.5 });
  b += t(24, 52, 'VRAM', { size: 8.6, weight: 700, fill: COLOR.mute });
  b += t(104, 52, '여유 — 전부 VRAM에', { size: 8.6, weight: 700, fill: COLOR.mute });
  b += t(284, 52, '그 위 — 느리거나 빠듯', { size: 8.6, weight: 700, fill: COLOR.mute });
  const row = (y, vram, fit, over) => {
    let o = rect(24, y, 70, 28, COLOR.text, { r: 4 }) + t(59, y + 18, vram, { size: 9.6, weight: 700, fill: '#fff', anchor: 'middle' });
    o += rect(104, y, 170, 28, COLOR.fit, { r: 4 }) + t(116, y + 18, fit, { size: 9.4, weight: 700, fill: '#fff' });
    o += rect(284, y, 332, 28, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(296, y + 18, over, { size: 8.8, fill: COLOR.text });
    return o;
  };
  b += row(62, '8GB', '7~8B', '12~14B 느림');
  b += row(96, '12GB', '12~14B', '20~22B 느림');
  b += row(130, '16GB', '14B', '20~22B 빠듯 · 32B 느림');
  b += row(164, '24GB', '20~22B', '32B 빠듯 · 70B 불가');
  b += row(198, '32GB', '32B', '70B 느림');
  b += t(24, 248, '8GB가 실질 하한 · 가중치가 이미 VRAM을 넘는 조합은 컨텍스트를 0으로 줄여도 안 들어감', { size: 8.4, fill: COLOR.over, weight: 700 });
  return figure(
    'Ollama VRAM별 모델 크기 한계선',
    W, 260, b,
    'Q4 양자화 기준으로 전부 VRAM에 올라가는 모델 크기는 8GB에서 7~8B, 12GB에서 12~14B, 16GB에서 14B, 24GB에서 20~22B, 32GB에서 32B입니다. 그 위 크기는 느리거나 빠듯하고, 24GB에서 70B는 불가입니다. 8GB가 실질적인 하한선이며, 가중치만으로 VRAM을 넘는 조합은 컨텍스트를 줄여도 들어가지 않습니다.'
  );
}

function devLaptopOrder() {
  const W = 640;
  let b = '';
  b += t(24, 24, '개발용 노트북 — 나중에 못 바꾸는 것부터 고른다', { weight: 600, size: 12.5 });
  const row = (y, n, item, tag, note, c) => {
    let o = t(24, y + 20, n, { size: 12, weight: 700, fill: c });
    o += rect(48, y, 150, 30, c, { r: 4 });
    o += t(60, y + 20, item, { size: 9.6, weight: 700, fill: '#fff' });
    o += rect(206, y, 150, 30, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(218, y + 20, tag, { size: 8.8, weight: 700 });
    o += t(368, y + 20, note, { size: 8.4, fill: COLOR.mute });
    return o;
  };
  b += row(42, '1', '램', '슬롯 없으면 못 바꿈', '슬롯이 있는지부터 · 도커·에뮬레이터면 32GB', COLOR.over);
  b += row(78, '2', '화면', '못 바꿈', '세로 픽셀·선명도가 매일의 체감', COLOR.over);
  b += row(114, '3', '그래픽카드', '못 바꿈', '로컬 LLM을 할 때만 — VRAM 8GB가 하한', COLOR.over);
  b += row(150, '4', 'SSD', '바꿀 수 있는 경우 많음', '여기서 아껴도 됨', COLOR.fit);
  b += row(186, '5', 'CPU', '못 바꾸지만', '요즘 것이면 대개 충분', COLOR.mute);
  return figure(
    '개발용 노트북 고르는 순서',
    W, 226, b,
    '개발용 노트북은 나중에 바꿀 수 없는 것부터 고릅니다. 램은 슬롯이 없으면 못 바꾸니 슬롯 여부부터 보고 도커·에뮬레이터를 쓰면 32GB, 화면과 그래픽카드도 바꿀 수 없어 화면은 매일의 체감으로, 그래픽카드는 로컬 LLM을 할 때만 따집니다. SSD는 바꿀 수 있는 경우가 많아 여기서 아끼고, CPU는 요즘 것이면 대개 충분합니다.'
  );
}

function scrollFastSplit() {
  const W = 640;
  let b = '';
  b += t(24, 24, '휠 스크롤이 너무 빠르다 — 양을 정하는 곳은 세 군데', { weight: 600, size: 12.5 });
  b += t(24, 48, '빠른 모양', { size: 9.6, weight: 700, fill: COLOR.text });
  const card = (x, head, sub, verdict, note, c) => {
    let o = rect(x, 58, 188, 44, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 12, 76, head, { size: 8.8, weight: 700 });
    o += t(x + 12, 92, sub, { size: 8, fill: COLOR.mute });
    o += `<path d="M${x + 94} 102 L${x + 94} 116" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 90} 111 L${x + 94} 116 L${x + 98} 111" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 120, 188, 34, c, { r: 4 });
    o += t(x + 12, 142, verdict, { size: 9.4, weight: 700, fill: '#fff' });
    o += t(x + 4, 170, note, { size: 8, fill: COLOR.mute });
    return o;
  };
  b += card(24, '어디서나 한 칸에 많이', '모든 프로그램에서 똑같이', '윈도우 스크롤 줄 수', '마우스 설정에서 낮추기', COLOR.fit);
  b += card(226, '휠이 혼자 계속 돎', '딸깍 걸림이 없음', '마우스의 휠 모드', '모드 전환 버튼 · 휠 누르기', COLOR.mute);
  b += card(428, '특정 프로그램에서만', '미끄러지듯 흘러감', '부드러운 스크롤', '그 프로그램 옵션 · 확장 끄기', COLOR.mute);
  b += rect(24, 186, 592, 26, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 203, '내려가다 반대로 튄다면 양이 아니라 휠 부품(인코더) 쪽 — 설정으로는 안 고쳐짐', { size: 8.4, weight: 700, fill: COLOR.over });
  return figure(
    '휠 스크롤 속도 판정',
    W, 220, b,
    '어디서나 휠 한 칸에 너무 많이 내려가면 윈도우의 스크롤 줄 수를 낮추고, 휠이 걸림 없이 혼자 계속 돌면 마우스의 휠 모드를 전환하며, 특정 프로그램에서만 빠르면 그 프로그램의 부드러운 스크롤을 끕니다. 내려가다 반대로 튀는 것은 설정이 아니라 휠 부품 쪽입니다.'
  );
}

function cursorTrailSplit() {
  const W = 640;
  let b = '';
  b += t(24, 24, '커서에 꼬리가 생긴다 — 어디서, 무엇이 번지는지로 가른다', { weight: 600, size: 12.5 });
  b += t(24, 48, '꼬리가 보이는 모양', { size: 9.6, weight: 700, fill: COLOR.text });
  const card = (x, head, sub, verdict, note, c) => {
    let o = rect(x, 58, 188, 44, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 12, 76, head, { size: 8.8, weight: 700 });
    o += t(x + 12, 92, sub, { size: 8, fill: COLOR.mute });
    o += `<path d="M${x + 94} 102 L${x + 94} 116" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 90} 111 L${x + 94} 116 L${x + 98} 111" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 120, 188, 34, c, { r: 4 });
    o += t(x + 12, 142, verdict, { size: 9.4, weight: 700, fill: '#fff' });
    o += t(x + 4, 170, note, { size: 8, fill: COLOR.mute });
    return o;
  };
  b += card(24, '커서 모양 그대로 여러 개', '어디서나 똑같이', '포인터 자국 기능', '마우스 속성 · 포인터 옵션에서 끄기', COLOR.fit);
  b += card(226, '움직이는 모든 것이 번짐', '창 · 스크롤 · 게임까지', '모니터 오버드라이브', '모니터 메뉴에서 한 단계 낮추기', COLOR.over);
  b += card(428, '특정 프로그램 위에서만', '바탕화면은 깨끗', '그 프로그램의 그리기', '하드웨어 가속 끄기 · 드라이버', COLOR.mute);
  b += rect(24, 186, 592, 26, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 203, '스크린샷엔 잔상이 안 찍히는 경우가 많음 → 격리는 모니터 메뉴 위에서 보거나 다른 모니터에 연결', { size: 8.4, weight: 700, fill: COLOR.text });
  return figure(
    '커서 꼬리 판정',
    W, 220, b,
    '커서 모양 그대로 여러 개가 어디서나 따라오면 윈도우의 포인터 자국 기능이라 마우스 속성의 포인터 옵션에서 끕니다. 창·스크롤·게임까지 움직이는 모든 것이 번지면 모니터 오버드라이브를 한 단계 낮추고, 특정 프로그램 위에서만 생기면 그 프로그램의 하드웨어 가속을 끕니다. 스크린샷에는 잔상이 찍히지 않는 경우가 많습니다.'
  );
}

function dragStuckSplit() {
  const W = 640;
  let b = '';
  b += t(24, 24, '드래그가 안 풀린다 — 컴퓨터는 버튼이 "아직 눌려 있다"고 안다', { weight: 600, size: 12.5 });
  b += rect(24, 40, 592, 30, COLOR.fit, { r: 6 });
  b += t(36, 60, '지금 당장: 같은 버튼 한 번 더 클릭 · 파일 끌기는 Esc로 취소 · 잘못 떨어뜨렸으면 Ctrl+Z', { size: 9, weight: 700, fill: '#fff' });
  const card = (x, y, head, sub, act, c) => {
    let o = rect(x, y, 288, 58, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += rect(x, y, 6, 58, c, { r: 2 });
    o += t(x + 16, y + 19, head, { size: 9.2, weight: 700 });
    o += t(x + 16, y + 35, sub, { size: 8.2, fill: COLOR.mute });
    o += t(x + 16, y + 50, act, { size: 8.4, weight: 700, fill: c });
    return o;
  };
  b += card(24, 82, '① 윈도우 클릭 잠금', '길게 누를 때마다 규칙적으로', '→ 마우스 속성 · 단추 탭에서 끄기', COLOR.over);
  b += card(328, 82, '② 버튼 접점', '오래 쓴 마우스 · 가끔 · 더블클릭도 같이', '→ 다른 마우스로 비교', COLOR.mute);
  b += card(24, 148, '③ 무선에서 빠진 신호', '커서 멈칫·건너뜀도 가끔', '→ 배터리 · 수신기 · 재연결', COLOR.mute);
  b += card(328, 148, '④ 특정 프로그램', '바탕화면에선 멀쩡', '→ 그 프로그램 업데이트·재시작', COLOR.mute);
  return figure(
    '드래그 안 풀림 판정',
    W, 216, b,
    '버튼을 뗐는데도 끌기가 이어지면 같은 버튼을 한 번 더 누르거나 Esc로 먼저 풉니다. 길게 누를 때마다 규칙적으로 그러면 윈도우 클릭 잠금, 오래 쓴 마우스에서 가끔이면 버튼 접점, 무선에서 커서 멈칫과 함께면 뗌 신호 누락, 특정 프로그램 안에서만이면 그 프로그램 쪽입니다.'
  );
}

function keyboardBeepMap() {
  const W = 640;
  let b = '';
  b += t(24, 24, '키 누를 때 삑 — 어느 키에서 나는지가 켜진 기능을 알려 준다', { weight: 600, size: 12.5 });
  b += t(24, 48, '삑 소리가 나는 키', { size: 9.6, weight: 700, fill: COLOR.text });
  const card = (x, head, verdict, note, c) => {
    let o = rect(x, 58, 188, 30, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 12, 77, head, { size: 8.8, weight: 700 });
    o += `<path d="M${x + 94} 88 L${x + 94} 102" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 90} 97 L${x + 94} 102 L${x + 98} 97" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 106, 188, 34, c, { r: 4 });
    o += t(x + 12, 128, verdict, { size: 9.6, weight: 700, fill: '#fff' });
    o += t(x + 4, 156, note, { size: 8, fill: COLOR.mute });
    return o;
  };
  b += card(24, 'Caps · Num · Scroll Lock만', '토글 키', '알림일 뿐 — 입력 이상 없음', COLOR.fit);
  b += card(226, 'Shift · Ctrl · Alt · Win', '고정 키', '누른 키가 다음 동작까지 유지됨', COLOR.mute);
  b += card(428, '모든 키', '필터 키', '톡톡 친 입력이 씹히거나 늦음', COLOR.over);
  b += rect(24, 172, 592, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 190, '끄는 곳: 설정 → 접근성 → 키보드 — 기능 스위치와 "바로 가기 키" 둘 다 끄기', { size: 8.8, weight: 700, fill: COLOR.text });
  b += t(36, 205, '바로 가기: Shift 연타(고정 키) · 오른쪽 Shift 길게(필터 키) — 게임 중 실수로 켜지기 쉬움', { size: 8.2, fill: COLOR.mute });
  return figure(
    '키보드 삑 소리 판정',
    W, 220, b,
    'Caps Lock·Num Lock·Scroll Lock을 누를 때만 삑 소리가 나면 토글 키, Shift·Ctrl·Alt·Win에서 나고 누른 키가 유지되면 고정 키, 모든 키에서 나고 입력이 씹히면 필터 키입니다. 설정 → 접근성 → 키보드에서 기능과 바로 가기 키를 둘 다 끄면 Shift 연타나 길게 누르기로 다시 켜지지 않습니다.'
  );
}

function aiToolWhereWork() {
  const W = 640;
  let b = '';
  b += t(24, 24, 'AI 코딩 도구 — 연산은 서버가, 그 코드를 돌리는 건 내 컴퓨터가', { weight: 600, size: 12.5 });
  const box = (x, head, l1, l2, verdict, c) => {
    let o = rect(x, 42, 284, 30, c, { r: 6 });
    o += t(x + 14, 62, head, { size: 9.6, weight: 700, fill: '#fff' });
    o += rect(x, 76, 284, 78, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 12, 96, l1, { size: 8.6, weight: 700 });
    o += t(x + 12, 114, l2, { size: 8.4, fill: COLOR.mute });
    o += t(x + 12, 140, verdict, { size: 9, weight: 700, fill: c });
    return o;
  };
  b += box(24, '서버 몫', 'AI가 코드를 읽고 쓰는 연산', '클로드 코드 · 커서 · 코파일럿 · 제미나이 CLI', '→ 사양과 거의 무관 (클로드 코드 공식 램 4GB)', COLOR.fit);
  b += box(332, '내 컴퓨터 몫', 'AI가 시킨 빌드 · 테스트 · 도커 · 에뮬레이터', 'AI가 있든 없든 원래 하던 개발 작업', '→ 기준은 개발용 노트북 사양 그대로', COLOR.mute);
  b += rect(24, 168, 592, 40, COLOR.over, { r: 6 });
  b += t(36, 186, '예외 하나: 로컬 LLM (Ollama · LM Studio) — 모델이 내 컴퓨터에서 돈다', { size: 9, weight: 700, fill: '#fff' });
  b += t(36, 200, '이때만 그래픽카드의 VRAM이 사양의 전부가 됩니다', { size: 8.4, fill: '#fff' });
  return figure(
    'AI 코딩 도구와 컴퓨터 사양',
    W, 216, b,
    '클로드 코드·커서·코파일럿 같은 AI 코딩 도구는 코드를 읽고 쓰는 연산을 서버에서 해서 내 컴퓨터 사양을 거의 타지 않습니다. 다만 AI가 시킨 빌드·테스트·도커 실행은 내 컴퓨터에서 돌기 때문에 기준은 원래의 개발용 사양 그대로이고, 모델을 내 컴퓨터에서 돌리는 로컬 LLM만 그래픽카드 VRAM이 사양을 정합니다.'
  );
}

function stuckModifierMap() {
  const W = 640;
  let b = '';
  b += t(24, 24, '클릭·휠·타자가 이상하다 — 윈도우가 "눌려 있다"고 아는 키 찾기', { weight: 600, size: 12.5 });
  const card = (x, key, l1, l2, c) => {
    let o = rect(x, 42, 140, 30, c, { r: 6 });
    o += t(x + 70, 62, key, { size: 11, weight: 700, fill: '#fff', anchor: 'middle' });
    o += rect(x, 76, 140, 54, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 10, 98, l1, { size: 8.4, weight: 700 });
    o += t(x + 10, 116, l2, { size: 8.4, weight: 700 });
    return o;
  };
  b += card(24, 'Alt', '더블클릭 → 속성 창', '파일이 안 열림', COLOR.over);
  b += card(174, 'Ctrl', '휠 → 확대·축소', '클릭 → 여러 개 선택', COLOR.mute);
  b += card(324, 'Shift', '대문자·특수문자', '클릭 → 범위 선택', COLOR.mute);
  b += card(474, 'Win', '키마다 창이 열림', '단축키가 실행됨', COLOR.mute);
  b += t(24, 154, '푸는 순서', { size: 9.6, weight: 700, fill: COLOR.text });
  const steps = ['① 그 키를 양쪽 다 여러 번', '② 고정 키 끄기 (접근성)', '③ 화면 키보드로 확인', '④ 다른 키보드로 격리'];
  steps.forEach((st, i) => {
    const x = 24 + i * 150;
    b += rect(x, 164, 142, 30, COLOR.fit, { r: 4 });
    b += t(x + 10, 183, st, { size: 8.6, weight: 700, fill: '#fff' });
  });
  b += t(24, 214, '원인: 뗀 신호가 빠짐(무선 끊김·원격 접속·가상 머신) · 고정 키 · 키가 실제로 덜 올라옴', { size: 8.2, fill: COLOR.mute });
  return figure(
    '눌린 채로 잡힌 키 판정',
    W, 224, b,
    '더블클릭하면 속성 창이 뜨면 Alt, 휠이 확대·축소되고 클릭이 여러 개를 선택하면 Ctrl, 대문자가 나오고 클릭이 범위를 잡으면 Shift, 키마다 창이 열리면 Win이 눌린 채로 잡힌 상태입니다. 그 키를 양쪽 다 여러 번 눌러 풀고, 안 되면 고정 키를 끄고 화면 키보드로 확인한 뒤 다른 키보드로 격리합니다.'
  );
}

function androidRamLadder() {
  const W = 640;
  let b = '';
  b += t(24, 24, '안드로이드 개발 노트북 — 램을 정하는 건 "에뮬레이터를 몇 대 띄우느냐"', { weight: 600, size: 12.5 });
  const row = (y, txt, ram, c) => rect(24, y, 300, 30, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 19, txt, { size: 8.8, weight: 700 }) + rect(332, y, 76, 30, c, { r: 4 }) + t(370, y + 20, ram, { size: 9.2, weight: 700, fill: '#fff', anchor: 'middle' });
  b += row(44, '실기기만 연결해서 개발', '16GB', COLOR.fit);
  b += row(80, '에뮬레이터 1대 + IDE', '16GB 빠듯', COLOR.mute);
  b += row(116, '에뮬레이터 1대 + IDE + 브라우저', '32GB', COLOR.over);
  b += row(152, '에뮬레이터 여러 대 (화면 크기별)', '32GB+', COLOR.over);
  b += rect(424, 44, 192, 138, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(436, 64, '램 다음은', { size: 9.4, weight: 700, fill: COLOR.text });
  const items = [['SSD', '1TB 권장'], ['CPU', '코어 수 = 빌드 시간'], ['화면', '세로 픽셀이 중요'], ['전용 그래픽', '필요 없음']];
  items.forEach((it, i) => {
    const y = 88 + i * 24;
    b += t(436, y, it[0], { size: 8.8, weight: 700 });
    b += t(512, y, it[1], { size: 8.2, fill: COLOR.mute });
  });
  b += t(24, 202, '16GB에서 버티려면 실기기 연결 · 에뮬레이터 한 대만 · 브라우저 탭 줄이기', { size: 8.4, fill: COLOR.mute });
  return figure(
    '안드로이드 개발 노트북 램 판정',
    W, 212, b,
    '실기기만 연결해 개발하면 16GB로 되고, 에뮬레이터 한 대와 IDE를 같이 띄우면 16GB는 빠듯하며, 브라우저까지 더하면 32GB, 화면 크기별로 에뮬레이터를 여러 대 띄우면 32GB 이상이 필요합니다. 램 다음으로는 SSD 1TB, 빌드 시간을 정하는 CPU 코어 수, 세로 픽셀이 넉넉한 화면을 보고, 전용 그래픽카드는 필요 없습니다.'
  );
}

function gamingLaptopFork() {
  const W = 640;
  let b = '';
  b += t(24, 24, '게이밍 노트북으로 개발 — 얻는 것과 내는 것, 그리고 어디서 쓰나', { weight: 600, size: 12.5 });
  const lane = (x, head, c, items) => {
    let o = rect(x, 40, 284, 28, c, { r: 6 });
    o += t(x + 14, 59, head, { size: 9.4, weight: 700, fill: '#fff' });
    o += rect(x, 72, 284, 56, COLOR.soft, { r: 4, stroke: COLOR.line });
    items.forEach((it, i) => { o += t(x + 12, 90 + i * 18, it, { size: 8.6, weight: 700 }); });
    return o;
  };
  b += lane(24, '얻는 것', COLOR.fit, ['램·SSD 슬롯 (나중에 늘림) · 전용 그래픽(VRAM)', '좋은 냉각 — 오래 도는 빌드·추론에 유리']);
  b += lane(332, '내는 것', COLOR.over, ['무게 2~3kg · 큰 어댑터', '짧은 배터리 · 팬 소음']);
  b += t(24, 152, '주로 어디서 쓰나?', { size: 9.6, weight: 700, fill: COLOR.text });
  const card = (x, head, verdict, c) => rect(x, 162, 188, 26, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(x + 10, 179, head, { size: 8.6, weight: 700 }) + rect(x, 192, 188, 28, c, { r: 4 }) + t(x + 10, 210, verdict, { size: 9, weight: 700, fill: '#fff' });
  b += card(24, '책상 중심 · 로컬 LLM 계획', '게이밍 노트북이 유리', COLOR.fit);
  b += card(226, '매일 들고 다님 · 카페에서 오래', '얇은 노트북', COLOR.mute);
  b += card(428, '책상에서만 · 이동 없음', '데스크톱이 더 나음', COLOR.over);
  return figure(
    '게이밍 노트북 개발 용도 판정',
    W, 230, b,
    '게이밍 노트북은 램·SSD 슬롯과 전용 그래픽, 좋은 냉각을 얻는 대신 2~3kg의 무게와 큰 어댑터, 짧은 배터리와 팬 소음을 냅니다. 책상 중심에 로컬 LLM 계획이 있으면 유리하고, 매일 들고 다니면 얇은 노트북이, 이동이 전혀 없으면 데스크톱이 더 낫습니다.'
  );
}

function webdevRamLadder() {
  const W = 640;
  let b = '';
  b += t(24, 24, '웹 개발 노트북 — 16GB냐 32GB냐는 "도커가 들어오느냐"', { weight: 600, size: 12.5 });
  const row = (y, txt, ram, c) => rect(24, y, 300, 30, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 19, txt, { size: 8.8, weight: 700 }) + rect(332, y, 70, 30, c, { r: 4 }) + t(367, y + 20, ram, { size: 9.6, weight: 700, fill: '#fff', anchor: 'middle' });
  b += row(44, '프론트만 — 에디터 + 브라우저 + 개발 서버', '16GB', COLOR.fit);
  b += row(80, '백엔드 포함 — 서버 + DB 하나', '16GB', COLOR.fit);
  b += row(116, '도커로 여러 서비스를 띄운다', '32GB', COLOR.over);
  b += row(152, '모노레포 · 서비스 여러 개 동시', '32GB', COLOR.over);
  b += rect(420, 44, 196, 138, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(432, 64, '램 다음은', { size: 9.4, weight: 700, fill: COLOR.text });
  const items = [['화면', '체감이 가장 큼'], ['SSD', '512GB로 시작 가능'], ['CPU', '요즘 것이면 대개 충분'], ['전용 그래픽', '필요 없음']];
  items.forEach((it, i) => {
    const y = 88 + i * 24;
    b += t(432, y, it[0], { size: 8.8, weight: 700 });
    b += t(510, y, it[1], { size: 8.2, fill: COLOR.mute });
  });
  b += t(24, 202, '램을 먹는 건 프레임워크가 아니라 브라우저 탭 · 에디터 · 타입 검사 같은 상시 프로세스', { size: 8.4, fill: COLOR.mute });
  return figure(
    '웹 개발 노트북 램 판정',
    W, 212, b,
    '프론트엔드만 하거나 백엔드에 DB 하나를 로컬로 띄우는 정도면 16GB로 되고, 도커로 여러 서비스를 띄우거나 모노레포에서 서비스 여럿을 동시에 돌리면 32GB가 필요합니다. 램 다음으로 체감이 큰 것은 화면이고, SSD는 512GB로 시작해도 되며, CPU는 대개 충분하고 전용 그래픽카드는 필요 없습니다.'
  );
}

function devCpuPriority() {
  const W = 640;
  let b = '';
  b += t(24, 24, '개발용 노트북 CPU — 보는 순서가 곧 중요도', { weight: 600, size: 12.5 });
  const row = (y, n, head, sub, w, c) => {
    let o = t(24, y + 20, n, { size: 12, weight: 700, fill: c });
    o += rect(48, y, w, 34, c, { r: 4 });
    o += t(60, y + 21, head, { size: 9.4, weight: 700, fill: '#fff' });
    o += t(48 + w + 10, y + 21, sub, { size: 8.4, fill: COLOR.mute });
    return o;
  };
  b += row(42, '1', '램 먼저', '부족하면 CPU가 좋아도 느림', 300, COLOR.over);
  b += row(84, '2', '접미사·두께 — 저전력형이냐 고성능형이냐', '같은 이름도 다른 물건', 360, COLOR.fit);
  b += row(126, '3', '등급 5 / 7 / 9 — 코어 수', '7이 기본값, 9는 빌드 잦을 때', 260, COLOR.fit);
  b += rect(24, 172, 592, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 190, '거의 신경 안 써도 되는 것: 세대(최근이면 충분) · 클럭', { size: 8.8, weight: 700, fill: COLOR.text });
  b += t(36, 205, 'NPU — 개발·로컬 LLM의 기본 경로와 거의 무관 (마케팅 중심이지만)', { size: 8.4, fill: COLOR.mute });
  return figure(
    '개발용 노트북 CPU 보는 순서',
    W, 220, b,
    '개발용 노트북은 CPU보다 램이 먼저이고, CPU에서는 등급 숫자보다 저전력형이냐 고성능형이냐(접미사·두께)가 먼저입니다. 등급 5·7·9는 코어 수를 정하는데 7이 기본값이고 9는 빌드가 잦을 때만 값을 합니다. 세대와 클럭은 거의 신경 쓰지 않아도 되고, NPU는 개발과 로컬 LLM의 기본 경로와 거의 무관합니다.'
  );
}

function typingDeleteSplit() {
  const W = 640;
  let b = '';
  b += t(24, 24, '글자가 지워진다 — 어떻게 지워지는지가 범인을 가른다', { weight: 600, size: 12.5 });
  b += t(24, 48, '지워지는 모양', { size: 9.6, weight: 700, fill: COLOR.text });
  const card = (x, head, sub, verdict, note, c) => {
    let o = rect(x, 58, 188, 44, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 12, 76, head, { size: 8.8, weight: 700 });
    o += t(x + 12, 92, sub, { size: 8, fill: COLOR.mute });
    o += `<path d="M${x + 94} 102 L${x + 94} 116" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 90} 111 L${x + 94} 116 L${x + 98} 111" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 120, 188, 34, c, { r: 4 });
    o += t(x + 12, 142, verdict, { size: 9.6, weight: 700, fill: '#fff' });
    o += t(x + 4, 170, note, { size: 8, fill: COLOR.mute });
    return o;
  };
  b += card(24, '뒤 글자가 하나씩 먹힘', '치는 만큼 커서 뒤가 사라짐', '덮어쓰기 모드', 'Insert 키 한 번 · 한글은 [수정]→[삽입]', COLOR.fit);
  b += card(226, '스페이스·엔터에서', '방금 쓴 마지막 글자가 사라짐', '한글 입력기 조합', '다른 프로그램 비교 → 입력기 설정', COLOR.mute);
  b += card(428, '손대지 않았는데', '혼자 지워짐 · 한 번에 여러 글자', '키 눌림·접점 문제', '화면 키보드 · 다른 키보드로 격리', COLOR.over);
  b += rect(24, 186, 592, 26, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 203, '특정 프로그램에서만 그렇다면 그 프로그램 쪽(모드·업데이트) · 메모장에서도 그렇다면 윈도우·키보드 쪽', { size: 8.4, weight: 700, fill: COLOR.text });
  return figure(
    '글자 지워짐 판정',
    W, 220, b,
    '치는 만큼 커서 뒤 글자가 하나씩 사라지면 덮어쓰기 모드라 Insert 키를 한 번 누르고, 한글 프로그램은 상태 표시줄의 [수정]을 [삽입]으로 바꿉니다. 스페이스·엔터를 누를 때 마지막 글자가 사라지면 한글 입력기 조합 문제이고, 손대지 않았는데 지워지면 키가 눌린 채이거나 접점 문제라 화면 키보드와 다른 키보드로 격리합니다.'
  );
}

function minipcDevFit() {
  const W = 640;
  let b = '';
  b += t(24, 24, '미니PC로 개발 — 속은 노트북이라 판단도 노트북 기준 그대로', { weight: 600, size: 12.5 });
  const col = (x, head, c, lines) => {
    let o = rect(x, 40, 188, 30, c, { r: 6 });
    o += t(x + 12, 60, head, { size: 9.6, weight: 700, fill: '#fff' });
    lines.forEach((ln, i) => {
      const y = 80 + i * 32;
      o += rect(x, y, 188, 26, COLOR.soft, { r: 4, stroke: COLOR.line });
      o += t(x + 10, y + 17, ln, { size: 8.6, weight: 700 });
    });
    return o;
  };
  b += col(24, '되는 것 — CPU·램 작업', COLOR.fit, ['웹·백엔드·파이썬 → 16GB', '도커·안드로이드 → 32GB', '빌드·테스트 서버']);
  b += col(226, '막히는 것 — 외장 GPU', COLOR.over, ['로컬 LLM (CPU로는 느림)', '게임은 가벼운 것까지', '영상 편집 겸용']);
  b += col(428, '오히려 유리 — 상시 가동', COLOR.fit, ['전기를 적게 먹음', '조용하고 자리 안 차지', '개발 서버·홈서버']);
  b += rect(24, 184, 592, 46, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 202, '사기 전: CPU 사양표의 세그먼트(모바일) 확인 · "SO-DIMM 슬롯" 표기면 램 증설 가능', { size: 8.8, weight: 700, fill: COLOR.text });
  b += t(36, 219, '저가형 N 계열은 메모리 채널 1개 — CPU 추론이 한층 더 느림', { size: 8.4, fill: COLOR.mute });
  return figure(
    '미니PC 개발 용도 판정',
    W, 238, b,
    '미니PC는 노트북용 CPU를 쓰는 구조라 노트북 기준이 그대로 적용됩니다. CPU·램으로 하는 웹·백엔드·도커 개발은 되고(도커·안드로이드는 32GB), 외장 그래픽카드가 필요한 로컬 LLM·게임·영상은 막히며, 전기를 적게 먹고 조용해 상시 가동 서버로는 오히려 유리합니다. 사기 전에는 CPU 모델명 끝 글자와 SO-DIMM 슬롯 표기를 확인합니다.'
  );
}

function cursorGoneSplit() {
  const W = 640;
  let b = '';
  b += t(24, 24, '커서가 사라졌다 — "안 보이는" 건지 "안 움직이는" 건지부터', { weight: 600, size: 12.5 });
  b += rect(24, 40, 592, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 60, '버튼 위에 올리면 강조되거나 클릭이 먹나? (보이지 않아도 반응은 있나)', { size: 9, weight: 700 });
  const lane = (x, head, c, items) => {
    let o = `<path d="M${x + 142} 70 L${x + 142} 82" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 138} 77 L${x + 142} 82 L${x + 146} 77" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 86, 284, 28, c, { r: 6 });
    o += t(x + 14, 105, head, { size: 9.4, weight: 700, fill: '#fff' });
    items.forEach((it, i) => {
      const y = 122 + i * 46;
      o += rect(x, y, 284, 40, COLOR.soft, { r: 4, stroke: COLOR.line });
      o += t(x + 12, y + 17, it[0], { size: 8.8, weight: 700 });
      o += t(x + 12, y + 32, it[1], { size: 8, fill: COLOR.mute });
    });
    return o;
  };
  b += lane(24, '예 — 안 보일 뿐', COLOR.fit, [['다른 화면으로 넘어감 (듀얼·TV 연결 이력)', 'Ctrl 위치 표시 · Win+P → PC 화면만'], ['특정 창 안에서만 숨음', '게임 창 전환 · 하드웨어 가속 끄기']]);
  b += lane(332, '아니오 — 안 움직임', COLOR.over, [['입력이 끊김', '다른 포트 → 수신기·배터리 → 다른 마우스'], ['노트북 터치패드만 안 됨', '터치패드 끄기 키 · 설정의 켜기 스위치']]);
  b += rect(24, 222, 592, 26, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 239, '커서 없이 움직이기: Win 키 → 글자 쳐서 검색 · Tab · 방향키 · Enter · Ctrl+Alt+Del', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '마우스 커서 사라짐 판정',
    W, 256, b,
    '버튼 위에 올렸을 때 반응이 있으면 커서는 안 보일 뿐이라, 다른 화면으로 넘어갔는지 Ctrl 위치 표시와 Win+P로 확인하고, 특정 창에서만 사라지면 게임 창이나 하드웨어 가속 쪽입니다. 반응이 전혀 없으면 입력이 끊긴 것이라 포트·수신기·배터리·다른 마우스 순서로 보고, 노트북 터치패드만 안 되면 끄기 키와 설정을 확인합니다.'
  );
}

function nasWhatYouBuy() {
  const W = 640;
  let b = '';
  b += t(24, 24, '기성 NAS vs 자작 NAS — 값의 차이는 하드웨어가 아니라 "누가 지느냐"', { weight: 600, size: 12.5 });
  const lane = (x, head, c, steps) => {
    let o = rect(x, 40, 284, 30, c, { r: 6 });
    o += t(x + 14, 60, head, { size: 9.6, weight: 700, fill: '#fff' });
    steps.forEach((st, i) => {
      const y = 80 + i * 34;
      o += rect(x, y, 284, 28, COLOR.soft, { r: 4, stroke: COLOR.line });
      o += t(x + 12, y + 18, st, { size: 8.8, weight: 700 });
    });
    return o;
  };
  b += lane(24, '기성 NAS — 값에 들어 있는 것', COLOR.fit, ['완성된 소프트웨어 (앱·자동 백업·외부 접속)', '보안 업데이트의 책임 — 제조사', '고장 났을 때 물어볼 곳']);
  b += lane(332, '자작 NAS — 내 몫이 되는 것', COLOR.over, ['위 기능을 하나씩 직접 세우기 (= 구축)', '보안 업데이트·호환성 확인 직접', '고장 원인 분리 직접 (부품·OS·디스크)']);
  b += rect(24, 190, 592, 46, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 208, '갈림길은 성능이 아니라 시간 — 구축·유지가 재미면 자작, 숙제면 기성', { size: 8.8, weight: 700, fill: COLOR.text });
  b += t(36, 225, '가족 사진·중요 자료가 올라가면 기성 쪽으로 · 미니PC 자작은 저장 자리(디스크 베이)가 병목', { size: 8.4, fill: COLOR.mute });
  return figure(
    '기성 NAS와 자작 NAS의 차이',
    W, 244, b,
    '기성 NAS의 값에는 완성된 소프트웨어, 보안 업데이트의 책임, 고장 때 물어볼 곳이 들어 있고, 자작 NAS에서는 이것들이 전부 내 몫이 됩니다. 그래서 갈림길은 성능이 아니라 구축과 유지에 드는 시간이며, 중요한 자료가 올라가면 기성 쪽으로 기울고, 미니PC 자작은 디스크를 꽂을 자리가 병목입니다.'
  );
}

function minipcGameWeight() {
  const W = 640;
  let b = '';
  b += t(24, 24, '미니PC 게임 — 갈림길은 게임의 무게 (내장그래픽 기준)', { weight: 600, size: 12.5 });
  const box = (x, w, head, verdict, c) => rect(x, 44, w, 56, c, { r: 6 }) + t(x + 12, 66, head, { size: 9.4, weight: 700, fill: '#fff' }) + t(x + 12, 86, verdict, { size: 8.6, fill: '#fff' });
  b += box(24, 188, '2D · 인디', '대부분 여유', COLOR.fit);
  b += box(222, 196, '롤 · 발로란트 급', '상위 내장그래픽이면 무난 (옵션 조정)', COLOR.fit);
  b += box(428, 188, '대작 3D 최신작', '이 물건의 영역이 아님', COLOR.over);
  b += `<path d="M24 118 L606 118" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M600 113 L606 118 L600 123" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
  b += t(24, 136, '무거울수록 같이 커지는 것: 지속 고부하 → 발열 · 팬 소음 · 시간이 갈수록 프레임 처짐', { size: 8.6, weight: 700, fill: COLOR.text });
  b += rect(24, 150, 592, 46, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 168, '같은 "미니PC"라도: 사무용 저가 내장그래픽은 한 칸 아래 · 그래픽카드 추가는 불가', { size: 8.6, weight: 700, fill: COLOR.text });
  b += t(36, 185, '외장 그래픽이 든 "게이밍 미니PC"는 작은 데스크톱 — 다른 부류로 따로 비교', { size: 8.4, fill: COLOR.mute });
  return figure(
    '미니PC 게임 판정',
    W, 204, b,
    '미니PC의 게임 성능은 내장그래픽이 정해서, 2D·인디 게임은 대부분 여유이고 롤·발로란트 급은 상위 내장그래픽이면 옵션을 조정해 무난하며, 대작 3D 최신작은 이 물건의 영역이 아닙니다. 게임이 무거울수록 발열·소음·프레임 처짐이 같이 커지고, 사무용 저가 모델은 한 칸 아래이며 그래픽카드 추가는 안 됩니다.'
  );
}

function btMissingLayers() {
  const W = 640;
  let b = '';
  b += t(24, 24, '블루투스 버튼이 사라졌다 — 무엇이 사라졌는지 층으로 가른다', { weight: 600, size: 12.5 });
  const q = (y, txt) => rect(24, y, 330, 36, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 22, txt, { size: 9, weight: 700 });
  const stop = (y, lab, txt, c) => `<path d="M358 ${y + 18} L376 ${y + 18}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M371 ${y + 14} L376 ${y + 18} L371 ${y + 22}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(367, y + 11, lab, { size: 8, fill: COLOR.mute, anchor: 'middle' }) + rect(382, y, 234, 36, c, { r: 4 }) + t(394, y + 22, txt, { size: 8.6, weight: 700, fill: '#fff' });
  const down = (y, lab) => `<path d="M60 ${y} L60 ${y + 14}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M56 ${y + 9} L60 ${y + 14} L64 ${y + 9}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(70, y + 11, lab, { size: 8, fill: COLOR.mute });
  b += q(44, '① 설정 앱에는 블루투스 켜기 스위치가 있나?');
  b += stop(44, '예', '버튼만 빠짐 — Win+A → 연필로 다시 추가', COLOR.fit);
  b += down(82, '아니오');
  b += q(98, '② 장치 관리자에 Bluetooth 항목이 있나?');
  b += stop(98, '예', '장치 꼬임 — 완전 종료 → 드라이버 → 서비스', COLOR.mute);
  b += down(136, '아니오');
  b += q(152, '③ 어제까지는 됐나?');
  b += stop(152, '예', '숨음 — 완전 종료 → 비행기 모드·무선 키·동글', COLOR.mute);
  b += down(190, '아니오 (처음부터 없음)');
  b += rect(24, 206, 592, 36, COLOR.over, { r: 4 });
  b += t(36, 228, '블루투스가 없는 컴퓨터일 수 있음 — 데스크톱은 무선 기능 보드·무선 카드가 있어야 · USB 동글로 더하기', { size: 8.8, weight: 700, fill: '#fff' });
  return figure(
    '블루투스 사라짐 판정 순서',
    W, 252, b,
    '설정 앱에 블루투스 스위치가 있으면 빠른 설정의 버튼만 빠진 것이라 Win+A의 편집으로 다시 넣습니다. 설정에도 없지만 장치 관리자에 Bluetooth 항목이 있으면 Shift를 누른 채 종료하는 완전 종료, 제조사 드라이버, 서비스 순으로 봅니다. 장치 관리자에도 없는데 어제까지 됐다면 완전 종료와 비행기 모드·무선 키·동글을 확인하고, 처음부터 없었다면 블루투스가 없는 컴퓨터일 수 있습니다.'
  );
}

function batterySwellSteps() {
  const W = 640;
  let b = '';
  b += t(24, 24, '노트북 배터리 부풀음 — 판정은 하나, "계속 쓰지 않는다"', { weight: 600, size: 12.5 });
  const lane = (x, head, c, steps) => {
    let o = rect(x, 40, 188, 30, c, { r: 6 });
    o += t(x + 12, 60, head, { size: 9.6, weight: 700, fill: '#fff' });
    steps.forEach((st, i) => {
      const y = 80 + i * 34;
      o += rect(x, y, 188, 28, COLOR.soft, { r: 4, stroke: COLOR.line });
      o += t(x + 10, y + 18, st, { size: 8.6, weight: 700 });
    });
    return o;
  };
  b += lane(24, '신호', COLOR.mute, ['바닥이 들떠 덜컹거림', '터치패드가 솟아 뻑뻑함', '바닥판·키보드 틈 벌어짐', '덮개가 끝까지 안 닫힘']);
  b += lane(226, '지금 할 것', COLOR.fit, ['1. 저장 후 전원 끄기 (종료)', '2. 충전기 뽑기', '3. 서늘하고 타지 않는 곳에', '4. 서비스센터 문의']);
  b += lane(428, '하지 말 것', COLOR.over, ['눌러 펴기 · 무거운 것 올리기', '뚫기 · 공기 빼기', '억지로 빼기 (내장형)', '계속 충전 · 가방에 넣고 다니기']);
  b += rect(24, 222, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 240, '버릴 때: 일반 쓰레기 금지 → 서비스센터 회수 또는 지역 폐배터리 안내 · 열·냄새·연기면 떨어져서 도움 요청', { size: 8.4, weight: 700, fill: COLOR.text });
  return figure(
    '노트북 배터리 부풀음 대처',
    W, 258, b,
    '바닥 들뜸, 터치패드 솟음, 틈 벌어짐, 덮개가 안 닫히는 것은 배터리가 부푼 신호일 수 있습니다. 저장 후 전원을 끄고 충전기를 뽑아 서늘하고 타지 않는 곳에 둔 뒤 서비스센터에 문의합니다. 누르거나 뚫거나 억지로 빼지 말고, 버릴 때는 일반 쓰레기가 아니라 서비스센터나 지역 안내 경로를 따릅니다.'
  );
}

function laptopRamSolder() {
  const W = 640;
  let b = '';
  b += t(24, 24, '노트북 램 — 살 때 볼 것은 용량보다 "바꿀 수 있느냐"', { weight: 600, size: 12.5 });
  b += t(24, 48, '사양표에서 찾을 단어', { size: 9.6, weight: 700, fill: COLOR.text });
  const card = (x, head, verdict, note, c) => {
    let o = rect(x, 58, 188, 30, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 12, 77, head, { size: 8.8, weight: 700 });
    o += `<path d="M${x + 94} 88 L${x + 94} 102" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 90} 97 L${x + 94} 102 L${x + 98} 97" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 106, 188, 34, c, { r: 4 });
    o += t(x + 12, 128, verdict, { size: 9.6, weight: 700, fill: '#fff' });
    o += t(x + 4, 156, note, { size: 8, fill: COLOR.mute });
    return o;
  };
  b += card(24, '"온보드" · LPDDR5X', '교체 불가 (납땜)', '쓸 용량을 살 때 정함 → 넉넉히', COLOR.over);
  b += card(226, '"SO-DIMM" · 슬롯 N개', '교체 가능', '작게 시작해 나중에 증설해도 됨', COLOR.fit);
  b += card(428, '"LPCAMM2"', '교체 가능 (새 규격)', '모듈 한 장으로 듀얼 채널', COLOR.fit);
  b += rect(24, 174, 592, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 192, '이미 산 노트북: 작업 관리자 → 성능 → 메모리 → "사용된 슬롯"', { size: 8.8, weight: 700, fill: COLOR.text });
  b += t(36, 207, '1/2처럼 나오면 슬롯 있음 · 항목이 없거나 슬롯 수가 안 보이면 온보드일 가능성 큼 · 맥은 전부 불가', { size: 8.2, fill: COLOR.mute });
  return figure(
    '노트북 램 교체 가능 여부 확인',
    W, 222, b,
    '사양표에 온보드나 LPDDR5X가 적혀 있으면 램이 납땜돼 바꿀 수 없으니 쓸 용량을 살 때 넉넉히 정합니다. SO-DIMM이나 슬롯 개수가 적혀 있으면 나중에 늘릴 수 있고, LPCAMM2는 교체 가능한 새 규격으로 모듈 한 장이 두 채널을 가집니다. 이미 산 노트북은 작업 관리자의 사용된 슬롯 항목으로 확인합니다.'
  );
}

function usbFsChoice() {
  const W = 640;
  let b = '';
  b += t(24, 24, '"파일이 너무 큽니다" — 용량이 아니라 형식(FAT32)의 한 파일 상한', { weight: 600, size: 12.5 });
  b += rect(24, 40, 592, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 60, '확인: USB 우클릭 → 속성 → 파일 시스템 · FAT32면 파일 한 개 약 4GB까지 (빈 64GB USB도 같음)', { size: 8.8, weight: 700 });
  b += t(24, 92, '이 USB를 어디에 꽂나?', { size: 9.6, weight: 700, fill: COLOR.text });
  const card = (x, head, verdict, note, c) => {
    let o = rect(x, 102, 188, 30, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 12, 121, head, { size: 8.8, weight: 700 });
    o += `<path d="M${x + 94} 132 L${x + 94} 146" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 90} 141 L${x + 94} 146 L${x + 98} 141" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 150, 188, 34, c, { r: 4 });
    o += t(x + 12, 172, verdict, { size: 9.6, weight: 700, fill: '#fff' });
    o += t(x + 4, 200, note, { size: 8, fill: COLOR.mute });
    return o;
  };
  b += card(24, '윈도우 + 맥', 'exFAT', '양쪽 읽고 쓰기 · 큰 파일 용도에 무난', COLOR.fit);
  b += card(226, '윈도우 컴퓨터끼리만', 'NTFS (또는 exFAT)', '맥에선 기본 상태로 읽기만인 경우 많음', COLOR.fit);
  b += card(428, 'TV·차량·오래된 기기', '기기 지원 형식 확인', 'FAT32만 읽으면 → 영상을 줄여 저장', COLOR.mute);
  b += rect(24, 214, 592, 28, COLOR.over, { r: 4 });
  b += t(36, 232, '포맷은 전부 지운다 → 자료부터 옮기기 · convert 명령은 FAT32→NTFS만, 되돌리려면 포맷', { size: 8.8, weight: 700, fill: '#fff' });
  return figure(
    'USB 파일 시스템 고르기',
    W, 252, b,
    '"파일이 너무 큽니다"는 USB가 FAT32 형식이라 파일 한 개가 약 4GB를 넘지 못해서 생깁니다. 윈도우와 맥을 오가면 exFAT, 윈도우 컴퓨터끼리만 쓰면 NTFS도 되고, TV·차량처럼 FAT32만 읽는 기기에 꽂는다면 형식을 바꾸지 말고 영상을 4GB보다 작게 줄이거나 나눠 저장합니다. 포맷은 내용을 전부 지우니 자료부터 옮깁니다.'
  );
}

function wslRamSplit() {
  const W = 640;
  let b = '';
  b += t(24, 24, '.wslconfig는 램을 늘리지 않는다 — 칸막이를 옮길 뿐 (램 16GB 예)', { weight: 600, size: 12.5 });
  const x0 = 150, full = 466, unit = full / 16;
  const row = (y, label, sub, wsl) => {
    let o = t(24, y + 16, label, { size: 9.6, weight: 700 });
    o += t(24, y + 31, sub, { size: 8, fill: COLOR.mute });
    o += rect(x0, y + 4, unit * wsl, 30, COLOR.over, { r: 4 });
    o += t(x0 + 12, y + 24, 'WSL2·도커 상한 ' + wsl + 'GB', { size: 9, weight: 700, fill: '#fff' });
    o += rect(x0 + unit * wsl + 2, y + 4, unit * (16 - wsl) - 2, 30, COLOR.fit, { r: 4 });
    o += t(x0 + unit * wsl + 14, y + 24, '윈도우·브라우저·IDE 쪽 ' + (16 - wsl) + 'GB', { size: 9, weight: 700, fill: '#fff' });
    return o;
  };
  b += row(46, '기본값', '16GB에선 절반', 8);
  b += row(96, 'memory=6GB', '.wslconfig로 제한', 6);
  b += `<path d="M${x0 + unit * 8} 84 L${x0 + unit * 6} 100" stroke="${COLOR.mute}" stroke-width="1.4" stroke-dasharray="3 3"/>`;
  b += t(x0 + unit * 8 + 6, 92, '칸막이만 이동 — 합은 그대로 16GB', { size: 8, fill: COLOR.mute });
  b += rect(24, 148, 592, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 166, '상한은 "여기까지만" — 늘 그만큼 쓰는 게 아님 · 적용은 저장 후 wsl --shutdown(도커도 같이 꺼짐)', { size: 8.6, weight: 700, fill: COLOR.text });
  b += t(36, 181, '양쪽 다 모자라면 조절로는 안 풀림 → 램 용량 판정으로', { size: 8.4, fill: COLOR.mute });
  return figure(
    'WSL2 메모리 상한과 램 나눠 쓰기',
    W, 196, b,
    '램 16GB에서 WSL2는 기본값으로 절반인 8GB까지 쓸 수 있고, .wslconfig에서 memory=6GB로 제한하면 윈도우 쪽이 10GB로 늘어납니다. 전체 램이 늘어나는 것이 아니라 나눠 쓰는 칸막이가 옮겨지는 것이라, 양쪽 다 모자라면 설정이 아니라 램 용량을 판단할 차례입니다.'
  );
}

function ram64Decision() {
  const W = 640;
  let b = '';
  b += t(24, 24, '램 64GB로 올릴까 — 사용률이 아니라 "신호"와 "작업"이 정한다', { weight: 600, size: 12.5 });
  const q = (y, txt) => rect(24, y, 330, 36, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 22, txt, { size: 9, weight: 700 });
  const stop = (y, lab, txt, c) => `<path d="M358 ${y + 18} L376 ${y + 18}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M371 ${y + 14} L376 ${y + 18} L371 ${y + 22}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(367, y + 11, lab, { size: 8, fill: COLOR.mute, anchor: 'middle' }) + rect(382, y, 234, 36, c, { r: 4 }) + t(394, y + 22, txt, { size: 8.8, weight: 700, fill: '#fff' });
  const down = (y, lab) => `<path d="M60 ${y} L60 ${y + 14}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M56 ${y + 9} L60 ${y + 14} L64 ${y + 9}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(70, y + 11, lab, { size: 8, fill: COLOR.mute });
  b += q(44, '① 작업을 벌려 놓고 압박 신호가 보이나?');
  b += stop(44, '아니오', '32GB 그대로 — 올려도 안 빨라짐', COLOR.fit);
  b += down(82, '예 (커밋 초과 · 압축 수 GB · 전환 시 멈칫)');
  b += q(98, '② 용량이 아니라 배분 문제(WSL2 등)인가?');
  b += stop(98, '예', '배분부터 조정', COLOR.mute);
  b += down(136, '아니오');
  b += q(152, '③ 램을 크게 잡는 작업(VM·CPU 추론·영상)인가?');
  b += stop(152, '아니오', '원인 재확인 — 탭·도커는 대개 32GB 안', COLOR.mute);
  b += down(190, '예');
  b += rect(24, 206, 592, 36, COLOR.over, { r: 4 });
  b += t(36, 228, '64GB 자리 — 2슬롯이면 32GB×2 교체 · 노트북은 슬롯(온보드 여부)부터 확인', { size: 9, weight: 700, fill: '#fff' });
  return figure(
    '램 64GB 업그레이드 판단 순서',
    W, 252, b,
    '램 사용률이 높은 것만으로는 판단하지 않습니다. 작업을 평소처럼 벌려 놓고 커밋 초과·압축 메모리·전환 시 멈칫 같은 압박 신호가 있는지 보고, 그 원인이 WSL2 같은 배분 문제가 아닌지 가립니다. 가상머신·CPU 추론·영상처럼 램을 크게 잡는 작업일 때 64GB가 값을 하고, 2슬롯이면 32GB×2 교체가 깔끔합니다.'
  );
}

function thermalPadFlow() {
  const W = 640;
  let b = '';
  b += t(24, 24, '그래픽카드 써멀패드 교체 — 해야 할 카드는 세 관문을 통과한 카드뿐', { weight: 600, size: 12.5 });
  const q = (y, txt) => rect(24, y, 330, 36, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 22, txt, { size: 9, weight: 700 });
  const stop = (y, lab, txt, c) => `<path d="M358 ${y + 18} L376 ${y + 18}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M371 ${y + 14} L376 ${y + 18} L371 ${y + 22}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(367, y + 11, lab, { size: 8, fill: COLOR.mute, anchor: 'middle' }) + rect(382, y, 234, 36, c, { r: 4 }) + t(394, y + 22, txt, { size: 8.8, weight: 700, fill: '#fff' });
  const down = (y, lab) => `<path d="M60 ${y} L60 ${y + 14}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M56 ${y + 9} L60 ${y + 14} L64 ${y + 9}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(70, y + 11, lab, { size: 8, fill: COLOR.mute });
  b += q(44, '① 부하 중 메모리 온도가 계속 높고, 전보다 올랐나?');
  b += stop(44, '아니오', '그대로 — 분해할 이유 없음', COLOR.fit);
  b += down(82, '예');
  b += q(98, '② 먼지·기류·팬 커브부터 손봤나?');
  b += stop(98, '아니오', '그것부터 — 공짜인 단계', COLOR.mute);
  b += down(136, '예');
  b += q(152, '③ 보증이 남아 있나?');
  b += stop(152, '예', 'AS·점검 먼저 — 분해는 불리할 수 있음', COLOR.mute);
  b += down(190, '아니오');
  b += rect(24, 206, 592, 36, COLOR.over, { r: 4 });
  b += t(36, 228, '패드 교체 고려 — 자리마다 두께 확인 필수 · 자신 없으면 점검 맡길 때 함께', { size: 9, weight: 700, fill: '#fff' });
  return figure(
    '써멀패드 교체 판단 순서',
    W, 252, b,
    '부하 중 메모리 온도가 계속 높고 전보다 올랐는지부터 봅니다. 그렇다면 먼지 청소·기류·팬 커브를 먼저 손보고, 그래도 남았을 때 보증이 남아 있으면 AS나 점검을 먼저 받습니다. 세 관문을 다 지난 카드만 써멀패드 교체를 고려하고, 자리마다 다른 패드 두께를 맞추는 것이 관건입니다.'
  );
}

function laptopRamSticks() {
  const W = 640;
  let b = '';
  b += t(24, 24, '같은 32GB, 장수에 따라 길이 하나냐 둘이냐 (DDR5-5600 기준)', { weight: 600, size: 12.5 });
  const x0 = 200, max = 89.6, full = 330;
  const row = (y, label, sub, v, c, lanes) => {
    let o = t(24, y + 16, label, { size: 9.6, weight: 700 });
    o += t(24, y + 31, sub, { size: 8, fill: COLOR.mute });
    for (let i = 0; i < lanes; i++) o += rect(140 + i * 22, y + 6, 16, 26, COLOR.mute, { r: 2 });
    o += rect(x0, y + 6, full * v / max, 26, c, { r: 4 });
    o += t(x0 + full * v / max + 10, y + 24, v.toFixed(1) + ' GB/s', { size: 9.4, weight: 700, fill: c });
    return o;
  };
  b += row(50, '32GB × 1장', '길 하나', 44.8, COLOR.over, 1);
  b += row(100, '16GB × 2장', '길 둘 — 동시에 읽음', 89.6, COLOR.fit, 2);
  b += t(140, 158, '↑ 꽂힌 램 장수', { size: 8, fill: COLOR.mute });
  b += rect(24, 172, 592, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 190, '크게 체감: 내장 그래픽 화면 출력 · CPU로 AI 모델 돌리기 · 빌드', { size: 8.8, weight: 700, fill: COLOR.text });
  b += t(36, 205, '거의 없음: 에디터·브라우저 같은 가벼운 작업', { size: 8.4, fill: COLOR.mute });
  return figure(
    '램 장수와 대역폭',
    W, 220, b,
    '같은 32GB라도 한 장이면 길이 하나라 대역폭이 44.8GB/s이고, 16GB 두 장으로 나누면 동시에 읽어 89.6GB/s로 두 배가 됩니다(DDR5-5600, 클럭 × 8바이트 × 장수). 내장 그래픽이나 CPU로 AI 모델을 돌릴 때 크게 체감되고, 가벼운 작업에서는 차이가 거의 없습니다.'
  );
}

function stockFanDecision() {
  const W = 640;
  let b = '';
  b += t(24, 24, '케이스 기본 팬 바꿀까 — 불만이 "소리"냐 "온도"냐로 갈린다', { weight: 600, size: 12.5 });
  b += rect(24, 42, 592, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 62, '먼저 기본 팬으로 조립해 평소·게임 중 소리와 온도를 본다 — 불만 없으면 그대로', { size: 9, weight: 700 });
  const lane = (x, head, c, steps) => {
    let o = rect(x, 86, 284, 30, c, { r: 6 });
    o += t(x + 14, 106, head, { size: 9.6, weight: 700, fill: '#fff' });
    steps.forEach((st, i) => {
      const y = 126 + i * 36;
      o += rect(x, y, 284, 28, COLOR.soft, { r: 4, stroke: COLOR.line });
      o += t(x + 12, y + 18, (i + 1) + '. ' + st, { size: 8.8, weight: 700 });
      if (i < steps.length - 1) o += `<path d="M${x + 20} ${y + 28} L${x + 20} ${y + 36}" stroke="${COLOR.mute}" stroke-width="1.4"/>`;
    });
    return o;
  };
  b += lane(24, '소리가 거슬린다', COLOR.fit, ['팬 회전수 곡선부터 낮추기 (바이오스)', '그래도면 교체 — 큰 팬·4핀(PWM)', '웅웅 떨림이면 팬보다 공진 쪽']);
  b += lane(332, '온도가 높다', COLOR.over, ['옆판 열고 온도 비교 (5분 진단)', '뚝 떨어지면 기류: 방향·먼지·흡기', '그다음에 팬 교체·추가']);
  b += rect(24, 238, 592, 26, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 255, '교체할 땐: 자리별 지원 크기 · 4핀 여부 · 보드 단자 수 · 조명 규격', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '케이스 기본 팬 교체 판단',
    W, 272, b,
    '기본 팬으로 먼저 써 보고 불만이 없으면 그대로 둡니다. 소리가 거슬리면 팬 회전수 곡선부터 낮추고 그래도 남으면 큰 팬이나 4핀 팬으로 교체하는 순서이고, 온도가 높으면 옆판을 열어 기류 문제인지부터 가린 뒤 방향·먼지·흡기를 손보고 그다음에 팬을 바꿉니다.'
  );
}

function usedLaptopCheckable() {
  const W = 640;
  let b = '';
  b += t(24, 24, '중고 노트북 — 갈리는 건 상태가 아니라 "확인이 되느냐"', { weight: 600, size: 12.5 });
  const col = (x, head, sub, items, c) => {
    let o = rect(x, 42, 284, 30, c, { r: 6 });
    o += t(x + 14, 62, head, { size: 9.6, weight: 700, fill: '#fff' });
    o += t(x + 270, 62, sub, { size: 8, fill: '#fff', anchor: 'end' });
    items.forEach(([a, how], i) => {
      const y = 80 + i * 30;
      o += rect(x, y, 284, 26, COLOR.soft, { r: 4, stroke: COLOR.line });
      o += t(x + 12, y + 17, a, { size: 9, weight: 700 });
      o += t(x + 272, y + 17, how, { size: 8, fill: COLOR.mute, anchor: 'end' });
    });
    return o;
  };
  b += col(24, '✅ 숫자로 재짐', '받자마자 5분', [['배터리 잔여 용량', '배터리 리포트'], ['SSD 닳은 정도', 'Wear 값'], ['램 용량·슬롯', '작업 관리자'], ['VRAM', '작업 관리자']], COLOR.fit);
  b += col(332, '❌ 못 잼 — 진짜 리스크', '짧게 써선 안 드러남', [['냉각 상태(먼지·서멀)', '긴 부하에서만 드러남'], ['침수·수리 이력', '시리얼로 보증 조회'], ['배터리 팽창', '바닥·터치패드 들뜸'], ['힌지·키보드', '직접 만져 봄']], COLOR.over);
  b += rect(24, 210, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 228, '오른쪽이 크게 걸리는 용도(로컬 LLM처럼 오래 돌리는 작업)면 중고는 신중하게', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '중고 노트북 확인 가능 항목',
    W, 246, b,
    '배터리 잔여 용량, SSD 마모, 램 용량과 슬롯, VRAM은 명령이나 작업 관리자로 받자마자 숫자로 확인됩니다. 냉각 상태, 침수·수리 이력, 배터리 팽창, 힌지·키보드 마모는 짧게 써서는 드러나지 않아 진짜 리스크로 남고, 오래 돌리는 작업이 목적이면 이쪽이 크게 걸립니다.'
  );
}

function caseDustFactors() {
  const W = 640;
  let b = '';
  b += t(24, 24, '케이스에 쌓이는 먼지 — 메쉬 하나로 정해지지 않는다', { weight: 600, size: 12.5 });
  const box = (x, head, sub1, sub2, c) => rect(x, 46, 168, 92, c, { r: 6 }) + t(x + 84, 72, head, { size: 9.6, weight: 700, fill: '#fff', anchor: 'middle' }) + t(x + 84, 96, sub1, { size: 8.2, fill: '#fff', anchor: 'middle' }) + t(x + 84, 114, sub2, { size: 8.2, fill: '#fff', anchor: 'middle' });
  b += box(24, '① 들어오는 공기의 양', '메쉬 = 흡기 길이 넓음', '→ 먼지 길도 넓음 ↑', COLOR.mute);
  b += t(206, 98, '×', { size: 16, weight: 700, fill: COLOR.mute, anchor: 'middle' });
  b += box(220, '② 필터', '있고 촘촘하면 많이 걸러짐', '없으면 차이가 확연 ↑↑', COLOR.fit);
  b += t(402, 98, '×', { size: 16, weight: 700, fill: COLOR.mute, anchor: 'middle' });
  b += box(416, '③ 놓는 자리', '바닥·카펫·반려동물', '→ 공기 자체가 먼지 ↑', COLOR.over);
  b += rect(24, 154, 592, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 172, '필터 있는 메쉬 + 바닥에서 띄운 자리 → 실사용에서 큰 문제는 적은 편', { size: 8.8, weight: 700, fill: COLOR.text });
  b += t(36, 187, '필터 없는 메쉬 + 바닥·반려동물 → 청소 주기가 짧아지는 조합', { size: 8.4, fill: COLOR.mute });
  return figure(
    '케이스 먼지 유입의 세 변수',
    W, 202, b,
    '메쉬 케이스는 흡기 길이 넓어 먼지가 들어올 길도 넓지만, 실제로 쌓이는 양은 필터의 유무와 촘촘함, 그리고 본체를 놓는 자리의 공기가 함께 정합니다. 필터가 있는 메쉬를 바닥에서 띄워 두면 실사용에서 큰 문제는 적은 편이고, 필터 없는 메쉬를 바닥이나 반려동물 곁에 두면 청소 주기가 짧아집니다.'
  );
}

function bottomIntakePath() {
  const W = 640;
  let b = '';
  b += t(24, 24, '하단 흡기 팬 — 그래픽카드 바로 아래로 찬 공기를 넣을 때만 일한다', { weight: 600, size: 12.5 });
  const arr = (x1, y1, x2, y2, c) => {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 6;
    const p1 = [x2 - h * Math.cos(a - 0.5), y2 - h * Math.sin(a - 0.5)];
    const p2 = [x2 - h * Math.cos(a + 0.5), y2 - h * Math.sin(a + 0.5)];
    return `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${c}" stroke-width="2"/><path d="M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} L${x2} ${y2} L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}" fill="none" stroke="${c}" stroke-width="2"/>`;
  };
  const X = 60, Y = 46, w = 340, h = 180;
  b += rect(X, Y, w, h, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(X + 6, Y + h - 6, '앞', { size: 8, fill: COLOR.mute });
  b += t(X + w - 16, Y + h - 6, '뒤', { size: 8, fill: COLOR.mute });
  // 그래픽카드
  b += rect(X + 70, Y + 92, 200, 22, COLOR.mute, { r: 3 });
  b += t(X + 170, Y + 107, '그래픽카드 (팬이 아래를 향함)', { size: 8, weight: 700, fill: '#fff', anchor: 'middle' });
  // 파워 구역
  b += rect(X + 220, Y + 140, 120, 40, COLOR.line, { r: 3 });
  b += t(X + 280, Y + 164, '파워', { size: 8, weight: 700, fill: COLOR.text, anchor: 'middle' });
  // 전면 흡기
  b += arr(X - 30, Y + 60, X + 20, Y + 60, COLOR.fit);
  // 하단 흡기 → 카드
  b += arr(X + 120, Y + h + 22, X + 120, Y + 118, COLOR.fit);
  b += arr(X + 170, Y + h + 22, X + 170, Y + 118, COLOR.fit);
  // 배기
  b += arr(X + w - 20, Y + 50, X + w + 24, Y + 50, COLOR.over);
  b += arr(X + 200, Y - 2, X + 200, Y - 12, COLOR.over);
  // 파워: 자기 흡기 → 바로 뒤로
  b += arr(X + 300, Y + h + 22, X + 300, Y + h + 2, COLOR.mute);
  b += arr(X + w - 4, Y + 168, X + w + 24, Y + 168, COLOR.mute);
  // 설명
  const note = (y, c, a, sub) => rect(446, y, 12, 12, c, { r: 3 }) + t(464, y + 10, a, { size: 9, weight: 700 }) + t(464, y + 24, sub, { size: 7.8, fill: COLOR.mute });
  b += note(60, COLOR.fit, '하단 흡기 → 카드 팬이 바로 마심', '전면 흡기가 약할수록 효과가 큼');
  b += note(104, COLOR.over, '데운 공기는 뒤·위로', '배기가 받아 줘야 흐름이 완성');
  b += note(148, COLOR.mute, '파워 흡기는 파워가 바로 내보냄', '그래픽카드 온도와는 거의 무관');
  return figure(
    '하단 흡기 팬의 공기 경로',
    W, 256, b,
    '대부분의 그래픽카드는 팬이 아래를 향해 공기를 빨아들이므로, 카드 바로 아래 바닥에서 찬 공기를 넣는 하단 흡기 팬은 카드에 직접 공기를 공급합니다. 전면 흡기가 약한 케이스일수록 효과가 크고, 이미 흡기가 충분하면 효과는 작습니다. 파워가 바닥에서 마시는 공기는 파워가 바로 뒤로 내보내므로 그래픽카드 온도와는 거의 관계가 없습니다.'
  );
}

function miniVsLaptopFlow() {
  const W = 640;
  let b = '';
  b += t(24, 24, '미니PC냐 노트북이냐 — 성능이 아니라 두 질문이 가른다', { weight: 600, size: 12.5 });
  const q = (y, txt) => rect(24, y, 330, 36, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 22, txt, { size: 9, weight: 700 });
  const yes = (y, txt, c) => `<path d="M358 ${y + 18} L376 ${y + 18}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M371 ${y + 14} L376 ${y + 18} L371 ${y + 22}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(367, y + 11, '예', { size: 8, fill: COLOR.mute, anchor: 'middle' }) + rect(382, y, 234, 36, c, { r: 4 }) + t(394, y + 22, txt, { size: 8.8, weight: 700, fill: '#fff' });
  const no = (y) => `<path d="M60 ${y} L60 ${y + 14}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M56 ${y + 9} L60 ${y + 14} L64 ${y + 9}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(70, y + 11, '아니오', { size: 8, fill: COLOR.mute });
  b += q(44, '① 밖에서 화면을 열 일이 한 달에 몇 번이라도?');
  b += yes(44, '노트북 — 미니PC는 그 몇 번을 못 해줌', COLOR.over);
  b += no(82);
  b += q(98, '② 모니터·키보드·마우스가 이미 있나?');
  b += yes(98, '미니PC — 같은 돈에서 사양이 나음', COLOR.fit);
  b += no(136);
  b += rect(24, 152, 592, 36, COLOR.soft, { r: 4, stroke: COLOR.line });
  b += t(36, 174, '없다면 그 값을 미니PC 쪽에 더해 비교 — 차이가 생각보다 줄어듦', { size: 9, weight: 700, fill: COLOR.mute });
  b += rect(24, 200, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 218, '같은 급이면 성능 차이는 작음 — 갈림길은 "들고 나갈 일"과 "이미 가진 물건"', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '미니PC와 노트북 판단 순서',
    W, 236, b,
    '밖에서 화면을 열 일이 한 달에 몇 번이라도 있으면 노트북입니다. 책상에서만 쓰고 모니터·키보드·마우스가 이미 있으면 같은 돈에서 미니PC가 낫고, 없다면 그 값을 미니PC 쪽에 더해 비교해야 공정합니다. 같은 급에서는 성능보다 이 두 질문이 선택을 가릅니다.'
  );
}

function curveEdgeDistance() {
  const W = 640;
  let b = '';
  b += t(24, 24, '커브가 하는 일 — 화면 양끝을 눈 쪽으로 당겨 거리를 고르게', { weight: 600, size: 12.5 });
  const panel = (cx, title, curved, c) => {
    let o = t(cx, 50, title, { size: 9.4, weight: 700, fill: c, anchor: 'middle' });
    const ey = 200, sy = 80, half = 120;
    // 눈
    o += `<circle cx="${cx}" cy="${ey}" r="7" fill="none" stroke="${COLOR.text}" stroke-width="2"/>`;
    o += t(cx, ey + 22, '눈', { size: 8, fill: COLOR.mute, anchor: 'middle' });
    // 화면 (위에서 본 모습)
    if (curved) {
      o += `<path d="M${cx - half} ${sy + 60} Q${cx} ${sy - 60} ${cx + half} ${sy + 60}" fill="none" stroke="${c}" stroke-width="5"/>`;
    } else {
      o += `<path d="M${cx - half} ${sy} L${cx + half} ${sy}" stroke="${c}" stroke-width="5"/>`;
    }
    const edgeY = curved ? sy + 60 : sy;
    // 거리선
    o += `<path d="M${cx} ${ey - 8} L${cx} ${sy + 3}" stroke="${COLOR.mute}" stroke-width="1.4" stroke-dasharray="4 3"/>`;
    o += `<path d="M${cx - 5} ${ey - 6} L${cx - half + 2} ${edgeY + 3}" stroke="${COLOR.mute}" stroke-width="1.4" stroke-dasharray="4 3"/>`;
    o += `<path d="M${cx + 5} ${ey - 6} L${cx + half - 2} ${edgeY + 3}" stroke="${COLOR.mute}" stroke-width="1.4" stroke-dasharray="4 3"/>`;
    return o;
  };
  b += panel(170, '평면 (넓은 화면)', false, COLOR.over);
  b += t(170, 248, '양끝이 중앙보다 멀고 비스듬함', { size: 8.6, weight: 700, fill: COLOR.over, anchor: 'middle' });
  b += panel(470, '커브드', true, COLOR.fit);
  b += t(470, 248, '양끝이 당겨져 거리가 비슷해짐', { size: 8.6, weight: 700, fill: COLOR.fit, anchor: 'middle' });
  b += rect(24, 262, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 280, '폭이 좁으면(27인치 16:9) 양끝 차이 자체가 작아 커브가 할 일이 없음 — 넓을수록 명분이 큼', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '평면과 커브드의 양끝 거리',
    W, 298, b,
    '위에서 내려다본 모습입니다. 넓은 평면 화면은 중앙보다 양끝이 눈에서 멀고 비스듬해지고, 커브드는 양끝을 눈 쪽으로 당겨 화면 전체를 비슷한 거리로 맞춥니다. 화면 폭이 좁으면 이 차이 자체가 작아서 커브가 할 일이 적습니다. 곡률은 알아보기 쉽게 과장해 그렸습니다.'
  );
}

function barebonePieces() {
  const W = 640;
  let b = '';
  b += t(24, 24, '베어본 = 반제품 — 들어 있는 것과 채워 넣을 것', { weight: 600, size: 12.5 });
  b += rect(24, 42, 230, 150, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(40, 64, '들어 있음', { size: 9.6, weight: 700, fill: COLOR.mute });
  ['케이스', '메인보드', '전원(어댑터)', 'CPU — 온보드형이면'].forEach((x, i) => { b += t(40, 90 + i * 22, '· ' + x, { size: 9, fill: COLOR.text }); });
  b += `<path d="M262 117 L284 117" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M279 113 L284 117 L279 121" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
  const slot = (y, n, head, sub) => rect(292, y, 324, 42, COLOR.fit, { r: 4 }) + t(306, y + 18, n + ' ' + head, { size: 9.4, weight: 700, fill: '#fff' }) + t(306, y + 33, sub, { size: 8, fill: '#fff' });
  b += slot(42, '①', '램', 'SO-DIMM(짧은 램) · 규격(DDR4/5)·슬롯 수 확인');
  b += slot(96, '②', 'SSD', '대개 M.2 2280 · 슬롯 개수·NVMe 세대');
  b += slot(150, '③', '운영체제', '윈도우 라이선스 값을 총액에 — 리눅스면 0');
  b += rect(24, 206, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 224, '사기 전 추가 확인: 소켓형이면 CPU·쿨러 높이까지 · 무선(WiFi) 모듈 포함 여부', { size: 8.6, weight: 700, fill: COLOR.over });
  return figure(
    '베어본 구성',
    W, 242, b,
    '베어본 미니PC는 케이스·메인보드·전원까지(온보드형이면 CPU까지) 조립된 반제품이라, 램(SO-DIMM)·SSD(대개 M.2)·운영체제 세 가지를 채워 넣어야 완성됩니다. CPU 소켓형이면 CPU와 쿨러 높이까지, 그리고 무선 모듈 포함 여부를 사기 전에 확인합니다.'
  );
}

function coolerDirection() {
  const W = 640;
  let b = '';
  b += t(24, 24, '타워 쿨러 방향 — 케이스의 배기 팬이 있는 쪽으로 바람을 보낸다', { weight: 600, size: 12.5 });
  const arr = (x1, y1, x2, y2, c) => {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 6;
    const p1 = [x2 - h * Math.cos(a - 0.5), y2 - h * Math.sin(a - 0.5)];
    const p2 = [x2 - h * Math.cos(a + 0.5), y2 - h * Math.sin(a + 0.5)];
    return `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${c}" stroke-width="2"/><path d="M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} L${x2} ${y2} L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}" fill="none" stroke="${c}" stroke-width="2"/>`;
  };
  // 케이스 옆모습 두 개: 왼쪽=앞, 오른쪽=뒤
  const panel = (x, title, sub, up) => {
    let o = t(x, 52, title, { size: 9.4, weight: 700, fill: up ? COLOR.mute : COLOR.fit });
    o += t(x, 66, sub, { size: 8, fill: COLOR.mute });
    o += rect(x, 76, 270, 120, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 6, 190, '앞', { size: 8, fill: COLOR.mute });
    o += t(x + 256, 190, '뒤', { size: 8, fill: COLOR.mute });
    // 쿨러 방열판
    o += rect(x + 140, up ? 120 : 104, up ? 70 : 34, up ? 34 : 70, COLOR.mute, { r: 3 });
    o += t(x + (up ? 175 : 157), up ? 141 : 143, '쿨러', { size: 8, weight: 700, fill: '#fff', anchor: 'middle' });
    // 흡기
    o += arr(x + 6, 140, x + 46, 140, COLOR.fit);
    if (!up) {
      o += arr(x + 100, 139, x + 136, 139, COLOR.fit);
      o += arr(x + 178, 139, x + 282, 139, COLOR.over);
      o += t(x + 214, 128, '후면 배기', { size: 8, weight: 700, fill: COLOR.over });
    } else {
      o += arr(x + 175, 186, x + 175, 158, COLOR.fit);
      o += arr(x + 175, 118, x + 175, 82, COLOR.over);
      o += t(x + 183, 100, '상단 배기', { size: 8, weight: 700, fill: COLOR.over });
    }
    return o;
  };
  b += panel(40, '기본 — 앞에서 받아 뒤로', '후면 배기 팬이 주력인 대부분의 케이스', false);
  b += panel(346, '대안 — 아래에서 받아 위로', '상단 배기가 있고 간섭·마운트 사정이 있을 때', true);
  b += rect(24, 210, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 228, '피할 것: 쿨러 바람이 앞쪽으로 나가는 방향 — 전면 흡기와 정면으로 맞부딪힘', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '타워 쿨러 장착 방향',
    W, 246, b,
    '대부분의 케이스는 앞에서 공기를 받아 뒤로 내보내므로, 타워 쿨러도 앞에서 받아 뒤쪽 배기 팬 쪽으로 밀어 주는 방향이 기본입니다. 상단에 배기 팬이 있고 램 간섭이나 마운트 사정이 있으면 아래에서 받아 위로 보내는 방향도 쓰입니다. 쿨러 바람이 앞쪽으로 나가 전면 흡기와 맞부딪히는 방향만 피하면 됩니다.'
  );
}

function codingStaticAreas() {
  const W = 640;
  let b = '';
  b += t(24, 24, '코딩 화면에서 하루 종일 그대로인 자리 — 번인은 여기서 시작된다', { weight: 600, size: 12.5 });
  const X = 24, Y = 40, w = 400, h = 200;
  b += rect(X, Y, w, h, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += rect(X, Y, w, 20, COLOR.over, { r: 4 });
  b += t(X + 10, Y + 14, '편집기 탭 막대', { size: 8.2, weight: 700, fill: '#fff' });
  b += rect(X, Y + 20, 90, h - 50, COLOR.over);
  b += t(X + 45, Y + 90, '파일 사이드바', { size: 8.2, weight: 700, fill: '#fff', anchor: 'middle' });
  b += rect(X + 90, Y + 20, w - 90, h - 74, COLOR.fit);
  b += t(X + 245, Y + 80, '코드 본문 — 계속 바뀜', { size: 9.4, weight: 700, fill: '#fff', anchor: 'middle' });
  b += rect(X + 90, Y + h - 54, w - 90, 24, COLOR.mute);
  b += t(X + 100, Y + h - 38, '터미널 프롬프트 — 거의 같은 자리', { size: 8.2, weight: 700, fill: '#fff' });
  b += rect(X, Y + h - 30, w, 14, COLOR.over);
  b += t(X + 10, Y + h - 20, '상태 표시줄', { size: 7.6, weight: 700, fill: '#fff' });
  b += rect(X, Y + h - 16, w, 16, COLOR.over, { r: 4 });
  b += t(X + 10, Y + h - 5, '작업 표시줄 · 시계', { size: 7.6, weight: 700, fill: '#fff' });
  // 범례
  const lg = (y, c, a, sub) => rect(444, y, 14, 14, c, { r: 3 }) + t(466, y + 11, a, { size: 9, weight: 700 }) + t(466, y + 25, sub, { size: 7.8, fill: COLOR.mute });
  b += lg(56, COLOR.over, '고정 — 같은 픽셀만 늙음', '켜는 순간부터 끄는 순간까지');
  b += lg(104, COLOR.mute, '거의 고정', '줄은 바뀌어도 자리는 비슷');
  b += lg(152, COLOR.fit, '바뀜 — 고르게 늙음', '영상·게임은 화면 전체가 이쪽');
  b += t(444, 214, '밝은 테마일수록 고정 영역이', { size: 8.2, fill: COLOR.mute });
  b += t(444, 228, '더 밝게 오래 켜져 불리', { size: 8.2, fill: COLOR.mute });
  return figure(
    '코딩 화면의 고정 영역',
    W, 250, b,
    '코딩 화면은 탭 막대, 사이드바, 상태 표시줄, 작업 표시줄처럼 하루 종일 같은 자리에 같은 것이 떠 있는 영역이 넓고, 바뀌는 건 가운데 코드 본문뿐입니다. OLED는 켜진 만큼 소자가 늙어서 이 고정 영역의 픽셀만 먼저 늙는 구조라, 화면 전체가 계속 바뀌는 영상·게임보다 불리합니다. 배치는 일반적인 편집기 화면을 단순화한 예시입니다.'
  );
}

function secondScreenLoad() {
  const W = 640;
  let b = '';
  b += t(24, 24, '게임 중 보조 화면 — 꽂는 건 공짜, 프레임을 가져가는 건 "그 위에서 도는 일"', { weight: 600, size: 12.5 });
  const x0 = 200, full = 280;
  const rows = [
    ['그냥 연결만', '아무것도 안 띄움', 0.03, '무시할 수준', COLOR.fit],
    ['정지 화면', '문서·채팅·공략', 0.06, '사실상 없음', COLOR.fit],
    ['영상 재생', '유튜브·방송 시청', 0.38, 'GPU 빠듯하면 체감', COLOR.mute],
    ['녹화·방송', '인코딩이 계속 돎', 0.8, '실질 부하', COLOR.over],
  ];
  rows.forEach(([a, sub, v, note, c], i) => {
    const y = 44 + i * 40;
    b += t(24, y + 15, a, { size: 9.4, weight: 700 });
    b += t(24, y + 28, sub, { size: 7.8, fill: COLOR.mute });
    b += rect(x0, y + 4, full, 22, COLOR.soft, { r: 4, stroke: COLOR.line });
    b += rect(x0, y + 4, Math.max(8, full * v), 22, c, { r: 4 });
    b += t(x0 + full + 12, y + 19, note, { size: 8.6, weight: 700, fill: c });
  });
  b += rect(24, 210, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 228, 'GPU가 원래 여유로우면 어느 경우든 체감이 작음 — 판정은 보조 화면을 끄고 켠 프레임 비교로', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '보조 화면 내용별 게임 부담',
    W, 246, b,
    '모니터를 하나 더 연결하는 것 자체나 정지 화면을 띄워 두는 것은 게임 프레임에 거의 영향이 없습니다. 영상을 재생하면 그래픽카드를 나눠 쓰게 되어 여유가 없을 때 체감되고, 녹화나 방송처럼 인코딩이 계속 도는 작업은 실질 부하입니다. 막대는 상대적인 부담을 나타낸 개념도입니다.'
  );
}

function fanHubDecision() {
  const W = 640;
  let b = '';
  b += t(24, 24, '팬 허브 필요한가 — 팬 개수가 아니라 "단자 수"와 "전류 합"을 센다', { weight: 600, size: 12.5 });
  const row = (y, cond, sub, ans, asub, c) => {
    let o = rect(24, y, 260, 40, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(36, y + 17, cond, { size: 9.2, weight: 700 });
    o += t(36, y + 32, sub, { size: 8, fill: COLOR.mute });
    o += `<path d="M290 ${y + 20} L308 ${y + 20}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M303 ${y + 16} L308 ${y + 20} L303 ${y + 24}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(314, y, 302, 40, c, { r: 4 });
    o += t(326, y + 17, ans, { size: 9.2, weight: 700, fill: '#fff' });
    o += t(326, y + 32, asub, { size: 8, fill: '#fff' });
    return o;
  };
  b += row(42, '팬 수 ≤ 보드 팬 단자 수', '남는 단자가 있다', '허브 없이 직결', '단자마다 속도를 따로 조절할 수 있음', COLOR.fit);
  b += row(92, '한두 개 넘침', '팬 전류 합이 단자 한도 안', '분배(Y) 케이블 · 데이지 체인 팬', '묶인 팬은 같은 속도로 돎', COLOR.mute);
  b += row(142, '많이 넘침 · 조명까지 여러 개', '단자 한 개 전류가 모자람', '전원 따로 받는 허브', '보드 단자 부담을 덜어 줌', COLOR.over);
  b += rect(24, 196, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 214, '조명 선은 회전 선과 별개 — 5V 3핀과 12V 4핀은 섞어 꽂지 말 것', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '팬 허브가 필요한 경우',
    W, 232, b,
    '팬 수가 보드의 팬 단자 수 안이면 허브 없이 직결하는 게 가장 단순하고 팬마다 속도도 따로 조절됩니다. 한두 개 넘치면 전류 합이 단자 한도 안에서 분배 케이블이나 데이지 체인 팬으로 묶을 수 있고, 많이 넘치면 전원을 따로 받는 허브가 보드 단자의 부담을 덜어 줍니다. 조명 선은 회전 선과 별개라 전압 규격을 따로 맞춰야 합니다.'
  );
}

function fModelFlow() {
  const W = 640;
  let b = '';
  b += t(24, 24, 'F 모델 살까 — 세 질문이면 갈린다', { weight: 600, size: 12.5 });
  const q = (y, txt) => rect(24, y, 330, 36, COLOR.soft, { r: 4, stroke: COLOR.line }) + t(36, y + 22, txt, { size: 9, weight: 700 });
  const yes = (y, txt, c) => `<path d="M358 ${y + 18} L376 ${y + 18}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M371 ${y + 14} L376 ${y + 18} L371 ${y + 22}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(367, y + 11, '예', { size: 8, fill: COLOR.mute, anchor: 'middle' }) + rect(382, y, 234, 36, c, { r: 4 }) + t(394, y + 22, txt, { size: 8.8, weight: 700, fill: '#fff' });
  const no = (y) => `<path d="M60 ${y} L60 ${y + 14}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M56 ${y + 9} L60 ${y + 14} L64 ${y + 9}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>` + t(70, y + 11, '아니오', { size: 8, fill: COLOR.mute });
  b += q(44, '① 그래픽카드 없이 쓸 가능성이 조금이라도?');
  b += yes(44, 'F 접기 — 화면 자체가 안 나옴', COLOR.over);
  b += no(82);
  b += q(98, '② 영상 편집이 주 용도 + 내장 가속을 쓰는 프로그램?');
  b += yes(98, '내장 있는 쪽 — 작업에 실익', COLOR.mute);
  b += no(136);
  b += q(152, '③ 차액으로 램·SSD·파워 구멍을 메울 수 있나?');
  b += yes(152, 'F — 아낀 돈이 더 일함', COLOR.fit);
  b += t(36, 208, '아니오(여유 있음) → 내장 있는 쪽을 보험으로 — 그래픽카드 고장 시 진단·비상 화면', { size: 8.4, weight: 700, fill: COLOR.mute });
  b += rect(24, 220, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 238, '그래픽카드를 쓰는 조립이면 게임·작업 성능 차이는 없음 — ③은 어느 쪽도 틀리지 않는 선택', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    'F 모델 판단 순서',
    W, 256, b,
    '그래픽카드 없이 쓸 가능성이 있으면 F 모델은 화면이 안 나오니 접습니다. 영상 편집이 주 용도이고 쓰는 프로그램이 내장 영상 가속을 활용하면 내장 있는 쪽이 실익이 있습니다. 그 외에는 차액으로 다른 부품을 보강할 수 있으면 F, 여유가 있으면 내장 있는 쪽을 진단용 보험으로 고르는 문제라 어느 쪽도 틀리지 않습니다.'
  );
}

function caseSizeGates() {
  const W = 640;
  let b = '';
  b += t(24, 24, '미니타워로 되나 — 크기 취향보다 "들어갈 것" 네 가지가 정한다', { weight: 600, size: 12.5 });
  b += t(296, 52, '미니타워로 대개 OK', { size: 9.2, weight: 700, fill: COLOR.fit, anchor: 'middle' });
  b += t(500, 52, '미들타워 쪽 / 숫자 확인', { size: 9.2, weight: 700, fill: COLOR.over, anchor: 'middle' });
  const row = (y, what, ok, big) => {
    let o = t(24, y + 22, what, { size: 9.4, weight: 700 });
    o += rect(196, y, 200, 34, COLOR.fit, { r: 4 });
    o += t(296, y + 21, ok, { size: 8.4, weight: 700, fill: '#fff', anchor: 'middle' });
    o += rect(404, y, 212, 34, COLOR.over, { r: 4 });
    o += t(510, y + 21, big, { size: 8.4, weight: 700, fill: '#fff', anchor: 'middle' });
    return o;
  };
  b += row(62, '① 메인보드 규격', 'M-ATX · ITX', 'ATX — 미니타워엔 안 들어감');
  b += row(102, '② 그래픽카드', '중급 · 2~2.5슬롯', '상급 3슬롯·긴 카드');
  b += row(142, '③ CPU 쿨러', '기본·중형 공랭', '대형 타워 공랭·큰 라디');
  b += row(182, '④ 저장장치', 'SSD 위주', 'HDD 여러 개');
  b += rect(24, 226, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 244, '오른쪽이 하나라도 있으면 그 케이스의 허용 숫자부터 — 크기 분류명이 아니라 스펙표로 판정', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '미니타워 판정 네 관문',
    W, 262, b,
    '미니타워는 보통 M-ATX 이하 보드를 받는 크기라 ATX 보드면 미들타워가 필요합니다. 그래픽카드·CPU 쿨러·저장장치는 중급 구성이면 대개 들어가고, 상급 3슬롯 카드나 대형 쿨러, 하드디스크 여러 개가 있으면 그 케이스의 허용 치수를 먼저 확인해야 합니다.'
  );
}

function stackedGaze() {
  const W = 640;
  let b = '';
  b += t(24, 24, '상하 듀얼 — 정면은 주인공 자리, 위는 "흘깃"의 자리', { weight: 600, size: 12.5 });
  // 사람(옆모습)
  b += `<circle cx="90" cy="136" r="16" fill="none" stroke="${COLOR.mute}" stroke-width="2"/>`;
  b += `<path d="M90 152 L90 196" stroke="${COLOR.mute}" stroke-width="2"/>`;
  // 모니터(옆에서 본 패널)
  b += rect(420, 110, 10, 54, COLOR.fit, { r: 2 });
  b += rect(420, 46, 10, 54, COLOR.over, { r: 2 });
  b += t(442, 141, '주 모니터 — 정면 눈높이', { size: 9, weight: 700, fill: COLOR.fit });
  b += t(442, 156, '오래 읽는 작업(코드·문서)', { size: 8, fill: COLOR.mute });
  b += t(442, 70, '위 모니터 — 고개를 들어야', { size: 9, weight: 700, fill: COLOR.over });
  b += t(442, 85, '채팅·모니터링처럼 흘깃 보는 것', { size: 8, fill: COLOR.mute });
  // 시선
  b += `<path d="M108 136 L416 137" stroke="${COLOR.fit}" stroke-width="2"/>`;
  b += `<path d="M106 130 L416 74" stroke="${COLOR.over}" stroke-width="2" stroke-dasharray="6 4"/>`;
  b += t(260, 154, '고개 그대로', { size: 8.4, weight: 700, fill: COLOR.fit, anchor: 'middle' });
  b += t(130, 64, '위 화면: 고개 들기 — 짧게는 괜찮고, 오래면 목이 값을 치름', { size: 8.4, weight: 700, fill: COLOR.over });
  b += rect(24, 210, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 228, '판정: 보조가 흘깃 용도면 위로 ✅  ·  보조도 오래 읽는다면 좌우가 기본', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '상하 배치의 시선 각도',
    W, 246, b,
    '주 모니터를 정면 눈높이에 두면 고개를 든 채 오래 볼 일이 없습니다. 위 모니터는 고개를 들어야 보이는 자리라 채팅이나 모니터링처럼 짧게 흘깃 보는 용도에 맞고, 문서나 코드처럼 오래 읽는 화면을 위에 두면 목이 그 값을 치릅니다.'
  );
}

function aquariumVsMesh() {
  const W = 640;
  let b = '';
  b += t(24, 24, '어항 케이스 — 유리가 열을 가두는 게 아니라, 공기가 들어오는 길이 좁아진다', { weight: 600, size: 12.5 });
  const arr = (x1, y1, x2, y2, c) => {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 6;
    const p1 = [x2 - h * Math.cos(a - 0.5), y2 - h * Math.sin(a - 0.5)];
    const p2 = [x2 - h * Math.cos(a + 0.5), y2 - h * Math.sin(a + 0.5)];
    return `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${c}" stroke-width="2"/><path d="M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} L${x2} ${y2} L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}" fill="none" stroke="${c}" stroke-width="2"/>`;
  };
  const panel = (x, mesh) => {
    let o = rect(x + 70, 58, 150, 110, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(x + 145, 117, mesh ? '전면 메쉬' : '전면·측면 유리', { size: 9, weight: 700, fill: COLOR.mute, anchor: 'middle' });
    // 배기: 뒤·위
    o += arr(x + 222, 78, x + 256, 78, COLOR.over);
    o += arr(x + 125, 56, x + 125, 40, COLOR.over);
    o += arr(x + 175, 56, x + 175, 40, COLOR.over);
    if (mesh) {
      [74, 98, 122, 146].forEach((y) => { o += arr(x + 28, y, x + 66, y, COLOR.fit); });
      o += t(x + 145, 204, '앞면 전체가 흡기 — 차가운 공기가 넓게 들어옴', { size: 8.4, weight: 700, fill: COLOR.fit, anchor: 'middle' });
    } else {
      o += `<path d="M${x + 70} 58 L${x + 70} 168" stroke="${COLOR.mute}" stroke-width="5"/>`;
      o += arr(x + 110, 188, x + 110, 172, COLOR.fit);
      o += arr(x + 150, 188, x + 150, 172, COLOR.fit);
      o += t(x + 145, 204, '하단·측면 틈으로만 흡기 — 길이 좁음', { size: 8.4, weight: 700, fill: COLOR.over, anchor: 'middle' });
    }
    return o;
  };
  b += panel(24, true);
  b += panel(336, false);
  b += rect(24, 216, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 234, '차이의 크기는 케이스 설계·팬 구성·그래픽카드 발열에 따라 — 판정은 부하 중 온도로', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '전면 메쉬와 어항 케이스의 흡기 경로',
    W, 252, b,
    '전면 메쉬 케이스는 앞면 전체로 차가운 공기를 받지만, 어항 케이스는 앞과 옆이 유리라 하단이나 측면 틈으로만 공기가 들어옵니다. 같은 팬 구성이면 흡기 길이 좁은 쪽이 불리한 편이고, 그 차이가 얼마나 되는지는 케이스 설계와 팬 구성, 그래픽카드 발열에 따라 달라 실제 부하 중 온도로 판정합니다.'
  );
}

function backup321() {
  const W = 640;
  let b = '';
  b += t(24, 24, '3-2-1 — 사본 셋, 매체 두 종류, 하나는 다른 장소', { weight: 600, size: 12.5 });
  const box = (x, head, sub, c, fg) => rect(x, 40, 180, 46, c, { r: 6, stroke: c === COLOR.soft ? COLOR.line : undefined }) + t(x + 90, 59, head, { size: 9.4, weight: 700, fill: fg, anchor: 'middle' }) + t(x + 90, 75, sub, { size: 8, fill: fg, anchor: 'middle' });
  b += box(24, '원본 — 내 컴퓨터', 'SSD · 매일 쓰는 자리', COLOR.soft, COLOR.text);
  b += box(230, '사본 ① 외장 HDD', '백업할 때만 연결', COLOR.fit, '#fff');
  b += box(436, '사본 ② 클라우드', '동기화 폴더 하나면 충분', COLOR.fit, '#fff');
  const span = (y, x1, x2, label, c) => rect(x1, y, x2 - x1, 4, c, { r: 2 }) + t(x1, y + 18, label, { size: 8.6, weight: 700, fill: c });
  b += span(100, 24, 616, '3 — 사본 셋: 하나가 죽어도 둘이 남습니다', COLOR.fit);
  b += span(130, 24, 410, '2 — 매체 두 종류: 같은 종류 둘은 같은 이유로 같이 죽을 수 있어서', COLOR.mute);
  b += span(160, 436, 616, '1 — 다른 장소 하나', COLOR.over);
  b += t(616, 196, '도난·화재·서지는 한 방에서 일어납니다', { size: 8, fill: COLOR.mute, anchor: 'end' });
  return figure(
    '3-2-1 백업 구조',
    W, 206, b,
    '원본인 내 컴퓨터에 더해 외장 HDD와 클라우드에 사본을 하나씩 두면 사본 셋, 매체 두 종류, 다른 장소 하나가 한 번에 채워집니다. 외장 HDD는 백업할 때만 연결하고, 클라우드가 다른 장소 역할을 맡습니다.'
  );
}

function refreshWhereItWorks() {
  const W = 640;
  let b = '';
  b += t(24, 24, '주사율이 일하는 곳 — 화면이 움직일 때뿐', { weight: 600, size: 12.5 });
  const x0 = 200, full = 300;
  const rows = [
    ['코드 읽기·쓰기', '정지 화면', 0.04, '체감 거의 없음', COLOR.mute],
    ['문서·표', '정지 화면', 0.04, '체감 거의 없음', COLOR.mute],
    ['스크롤·창 끌기', '움직이는 화면', 0.62, '부드러움 = 쾌적함', COLOR.fit],
    ['게임', '계속 움직임', 1, '제값을 하는 자리', COLOR.fit],
  ];
  rows.forEach(([a, sub, v, note, c], i) => {
    const y = 44 + i * 40;
    b += t(24, y + 15, a, { size: 9.4, weight: 700 });
    b += t(24, y + 28, sub, { size: 7.8, fill: COLOR.mute });
    b += rect(x0, y + 4, full, 22, COLOR.soft, { r: 4, stroke: COLOR.line });
    b += rect(x0, y + 4, Math.max(8, full * v), 22, c, { r: 4 });
    b += t(x0 + full + 12, y + 19, note, { size: 8.6, weight: 700, fill: c });
  });
  b += rect(24, 210, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 228, '예산이 갈리면 해상도 먼저 — 글자는 멈춘 화면에서 읽히고, 선명도가 그 품질을 정합니다', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '작업별 고주사율 체감',
    W, 246, b,
    '코드나 문서를 읽고 쓰는 동안 화면은 거의 멈춰 있어서 주사율이 일할 자리가 없습니다. 스크롤하거나 창을 끌 때는 부드러움으로 체감되고, 계속 움직이는 게임에서 제값을 합니다. 예산이 갈리면 글자 선명도를 정하는 해상도가 먼저입니다. 막대는 상대적인 체감 정도를 나타낸 개념도입니다.'
  );
}

function swapHomework() {
  const W = 640;
  let b = '';
  b += t(24, 24, '무엇을 바꾸느냐에 따라 붙는 숙제 — 재설치보다 인증·드라이버', { weight: 600, size: 12.5 });
  const cols = ['재설치', '정품 인증', '드라이버'];
  cols.forEach((c, i) => { b += t(236 + i * 128 + 60, 52, c, { size: 9.4, weight: 700, fill: COLOR.mute, anchor: 'middle' }); });
  const st = { ok: [COLOR.fit, '#fff'], warn: [COLOR.over, '#fff'], mid: [COLOR.mute, '#fff'] };
  const row = (y, who, sub, cells) => {
    let o = t(24, y + 15, who, { size: 9.4, weight: 700 });
    o += t(24, y + 29, sub, { size: 7.8, fill: COLOR.mute });
    cells.forEach(([k, txt], i) => {
      const x = 236 + i * 128;
      o += rect(x, y, 120, 36, st[k][0], { r: 4 });
      o += t(x + 60, y + 22, txt, { size: 8.4, weight: 700, fill: st[k][1], anchor: 'middle' });
    });
    return o;
  };
  b += row(62, 'CPU만 교체', '같은 보드', [['ok', '불필요'], ['ok', '대개 그대로'], ['ok', '대개 그대로']]);
  b += row(106, '메인보드 교체', '+CPU', [['ok', '대개 부팅됨'], ['warn', '재인증 걸릴 수 있음'], ['warn', '이전 보드 잔재']]);
  b += row(150, '세대 점프·오래 묵음', '램 규격까지 바뀜', [['mid', '클린설치 쪽'], ['warn', '재인증 걸릴 수 있음'], ['ok', '새로 깔면 해결']]);
  b += rect(24, 198, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 216, '보드를 바꿀 계획이면 교체 전에 마이크로소프트 계정에 라이선스 연결부터', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    'CPU·보드 교체 때 붙는 숙제',
    W, 234, b,
    'CPU만 바꾸면 재설치·인증·드라이버 모두 대개 그대로입니다. 메인보드를 바꾸면 대개 부팅은 되지만 정품 인증이 다시 걸릴 수 있고 이전 보드의 드라이버가 남습니다. 플랫폼 세대를 넘거나 시스템이 오래 묵었다면 클린설치가 계산에 맞는 쪽으로 기웁니다.'
  );
}

function weakestLink25g() {
  const W = 640;
  let b = '';
  b += t(24, 24, '2.5기가 요금제 — 속도는 경로에서 제일 약한 고리를 따라간다', { weight: 600, size: 12.5 });
  const names = ['요금제', '통신사 단말', '공유기 WAN', '허브·단자함', '랜카드', '케이블'];
  const arr = (x, y) => `<path d="M${x} ${y} L${x + 8} ${y}" stroke="${COLOR.mute}" stroke-width="1.4"/><path d="M${x + 4} ${y - 3} L${x + 8} ${y} L${x + 4} ${y + 3}" fill="none" stroke="${COLOR.mute}" stroke-width="1.4"/>`;
  const row = (y, label, vals, result, rc) => {
    let o = t(24, y - 6, label, { size: 9.2, weight: 700, fill: rc });
    vals.forEach((v, i) => {
      const x = 24 + i * 86;
      const bad = v === '1G';
      o += rect(x, y, 74, 34, bad ? COLOR.over : COLOR.fit, { r: 4 });
      o += t(x + 37, y + 14, names[i], { size: 7.8, weight: 700, fill: '#fff', anchor: 'middle' });
      o += t(x + 37, y + 27, v, { size: 8.6, weight: 700, fill: '#fff', anchor: 'middle' });
      if (i < 5) o += arr(x + 76, y + 17);
    });
    o += arr(24 + 5 * 86 + 76, y + 17);
    o += rect(546, y, 70, 34, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(581, y + 21, result, { size: 9, weight: 700, fill: rc, anchor: 'middle' });
    return o;
  };
  b += row(56, '전 구간 2.5G 이상', ['2.5G', '2.5G', '2.5G', '2.5G', '2.5G', 'CAT.5E'], '2.5G', COLOR.fit);
  b += row(124, '공유기 하나만 1G', ['2.5G', '2.5G', '1G', '2.5G', '2.5G', 'CAT.5E'], '1G', COLOR.over);
  b += rect(24, 176, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 194, '관문은 케이블보다 장비 — 2.5G 규격은 CAT.5E 배선에서 동작하도록 설계됨 (길이·상태에 따라)', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '2.5기가 경로의 약한 고리',
    W, 212, b,
    '2.5기가 요금제는 경로의 출발점 하나를 올린 것이라, 통신사 단말·공유기 WAN·허브·랜카드가 모두 2.5G를 받아줘야 끝까지 옵니다. 이 중 하나라도 1G면 그 지점에서 1G로 깎입니다. 케이블은 CAT.5E도 대개 되는 쪽이라 관문은 주로 장비입니다.'
  );
}

function colorDiffTriage() {
  const W = 640;
  let b = '';
  b += t(24, 24, '두 화면 색이 다르다 — "언제부터, 어떻게"가 정상과 고장을 가른다', { weight: 600, size: 12.5 });
  const row = (y, sym, sub, verdict, vsub, c) => {
    let o = rect(24, y, 250, 40, COLOR.soft, { r: 4, stroke: COLOR.line });
    o += t(36, y + 17, sym, { size: 9.2, weight: 700 });
    o += t(36, y + 32, sub, { size: 8, fill: COLOR.mute });
    o += `<path d="M280 ${y + 20} L298 ${y + 20}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M293 ${y + 16} L298 ${y + 20} L293 ${y + 24}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(304, y, 312, 40, c, { r: 4 });
    o += t(316, y + 17, verdict, { size: 9.2, weight: 700, fill: '#fff' });
    o += t(316, y + 32, vsub, { size: 8, fill: '#fff' });
    return o;
  };
  b += row(44, '처음부터 조금씩 달랐다', '누런 쪽·퍼런 쪽, 밝기 차이', '정상 — 패널이 다른 물건', '밝기 → 색온도 → OS 미세 보정으로 근접', COLOR.fit);
  b += row(96, '원래 비슷했는데 한쪽이 누레짐', '어느 날부터, 전체가 따뜻한 톤', '설정·모드 갈래', '야간 모드·색 모드·화면 모드부터 확인', COLOR.mute);
  b += row(148, '한쪽이 보라·초록빛으로 변함', '한 색이 빠진 듯 부자연스러움', '신호·고장 갈래 — 맞추기 대상 아님', '케이블 재장착 → 모니터 메뉴 색 확인 → 맞바꾸기', COLOR.over);
  return figure(
    '듀얼 모니터 색 차이의 세 갈래',
    W, 200, b,
    '처음부터 조금씩 다른 색은 패널 차이라 정상이고 눈으로 근접시키는 대상입니다. 원래 비슷했는데 한쪽이 누레졌다면 설정이나 모드 쪽을 먼저 봅니다. 한쪽이 보라색이나 초록빛처럼 한 색이 빠진 듯 변했다면 색 맞추기가 아니라 케이블·신호나 모니터 이상을 가리는 갈래입니다.'
  );
}

function resolutionTwoSources() {
  const W = 640;
  let b = '';
  b += t(24, 24, '해상도 목록은 두 군데서 옵니다 — 하나라도 끊기면 낮은 목록만 남는다', { weight: 600, size: 12.5 });
  const src = (y, head, sub, fail) => {
    let o = rect(24, y, 290, 40, COLOR.fit, { r: 4 });
    o += t(36, y + 17, head, { size: 9.4, weight: 700, fill: '#fff' });
    o += t(36, y + 32, sub, { size: 8, fill: '#fff' });
    o += t(36, y + 56, fail, { size: 8.4, fill: COLOR.over });
    return o;
  };
  b += src(44, '① 그래픽 드라이버', '컴퓨터가 그래픽카드를 제대로 앎', '끊기면 → "기본 디스플레이 어댑터" — 낮은 해상도 몇 개뿐');
  b += src(118, '② 모니터 정보', '모니터가 케이블로 "나는 이 해상도까지" 알려줌', '끊기면 → 안전한 낮은 목록 — 케이블·젠더·KVM 의심');
  const arr = (y1) => `<path d="M318 ${y1} C340 ${y1} 340 112 356 112" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
  b += arr(64) + arr(138);
  b += `<path d="M350 108 L356 112 L350 116" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
  b += rect(360, 88, 256, 48, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(488, 109, '설정의 해상도 목록', { size: 9.6, weight: 700, anchor: 'middle' });
  b += t(488, 126, '둘 다 살아 있어야 권장 해상도가 뜸', { size: 8.2, fill: COLOR.mute, anchor: 'middle' });
  b += rect(24, 192, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 210, '해상도는 맞는데 글씨만 크다면 → 고장이 아니라 배율(125%·150%) 설정입니다', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '해상도 목록이 만들어지는 두 경로',
    W, 228, b,
    '설정에 뜨는 해상도 목록은 그래픽 드라이버와, 모니터가 케이블로 보내는 자기 정보가 함께 있어야 제대로 채워집니다. 드라이버가 없으면 기본 디스플레이 어댑터로 낮은 해상도 몇 개만 뜨고, 모니터 정보가 중간에서 끊기면 안전한 낮은 목록만 남습니다. 해상도는 맞는데 글씨만 큰 것은 배율 설정 문제입니다.'
  );
}

function gpuEffectiveLength() {
  const W = 640;
  let b = '';
  b += t(24, 24, '케이스 허용 길이는 조건부 숫자 — 카드는 "실효 길이"와 비교', { weight: 600, size: 12.5 });
  const lab = (y, a, c) => t(24, y + 17, a, { size: 9.5, weight: 700, fill: c || COLOR.text });
  // 스펙
  b += lab(48, '케이스 스펙');
  b += rect(150, 48, 440, 26, COLOR.soft, { r: 4, stroke: COLOR.line });
  b += t(370, 65, '허용 길이 (어느 기준인지는 케이스마다 다름)', { size: 8.6, weight: 700, fill: COLOR.mute, anchor: 'middle' });
  // 실효
  b += lab(92, '전면 구성 반영', COLOR.fit);
  b += rect(150, 92, 366, 26, COLOR.fit, { r: 4 });
  b += t(333, 109, '실효 길이', { size: 8.6, weight: 700, fill: '#fff', anchor: 'middle' });
  b += rect(520, 92, 70, 26, COLOR.over, { r: 4 });
  b += t(555, 109, '전면 팬', { size: 8.4, weight: 700, fill: '#fff', anchor: 'middle' });
  // 카드
  b += lab(136, '그래픽카드');
  b += rect(150, 136, 350, 26, COLOR.mute, { r: 4 });
  b += t(325, 153, '카드 실측 길이 (같은 칩도 모델마다 다름)', { size: 8.6, weight: 700, fill: '#fff', anchor: 'middle' });
  b += `<path d="M518 86 L518 170" stroke="${COLOR.over}" stroke-width="1.4" stroke-dasharray="4 3"/>`;
  b += t(516, 186, '이 틈이 몇 mm뿐이면 숫자는 통과, 조립은 곡예 ↑', { size: 8.4, fill: COLOR.over, anchor: 'end' });
  b += rect(24, 200, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 218, '나머지 두 치수: ② 두께(슬롯) — 아래 슬롯·M.2 가림  ·  ③ 전원 커넥터 — 높이 + 케이블 꺾임 여유', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '케이스 허용 길이와 실효 길이',
    W, 236, b,
    '케이스 스펙의 허용 길이는 전면 팬이나 라디에이터를 달면 그만큼 줄어드는 조건부 숫자라, 카드 길이는 그 구성을 뺀 실효 길이와 비교해야 합니다. 차이가 몇 mm뿐인 조합은 숫자로는 들어가도 실제 장착은 빠듯해지는 영역입니다. 두께(슬롯 수)와 전원 커넥터 공간은 길이와 별개로 확인합니다.'
  );
}

function audioNoisePath() {
  const W = 640;
  let b = '';
  b += t(24, 24, '마우스 따라 지지직 — 소리가 "아날로그로 바뀌는 자리"가 어디냐의 차이', { weight: 600, size: 12.5 });
  const box = (x, y, w, txt, c, fg) => rect(x, y, w, 30, c, { r: 4, stroke: c === COLOR.soft ? COLOR.line : undefined }) + t(x + w / 2, y + 19, txt, { size: 8.6, weight: 700, fill: fg, anchor: 'middle' });
  const arr = (x, y) => `<path d="M${x} ${y} L${x + 12} ${y}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 7} ${y - 4} L${x + 12} ${y} L${x + 7} ${y + 4}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
  // 내장 단자
  b += t(24, 52, '내장 단자 (특히 전면)', { size: 9.5, weight: 700, fill: COLOR.over });
  b += box(24, 60, 96, '소리 데이터', COLOR.soft, COLOR.text);
  b += arr(124, 75);
  b += box(140, 60, 170, '메인보드 위에서 변환', COLOR.over, '#fff');
  b += arr(314, 75);
  b += box(330, 60, 150, '케이스 안 연장선', COLOR.over, '#fff');
  b += arr(484, 75);
  b += box(500, 60, 116, '스피커', COLOR.soft, COLOR.text);
  b += t(140, 106, '↑ 그래픽·전원 신호가 바쁜 이웃 — 아날로그 구간이 컴퓨터 안을 지나며 잡음이 샘', { size: 8.4, fill: COLOR.over });
  // 디지털 경로
  b += t(24, 138, 'USB 스피커·DAC / 모니터 스피커(HDMI·DP)', { size: 9.5, weight: 700, fill: COLOR.fit });
  b += box(24, 146, 96, '소리 데이터', COLOR.soft, COLOR.text);
  b += arr(124, 161);
  b += box(140, 146, 170, '디지털 그대로 케이블로', COLOR.fit, '#fff');
  b += arr(314, 161);
  b += box(330, 146, 150, '스피커·모니터 안에서 변환', COLOR.fit, '#fff');
  b += arr(484, 161);
  b += box(500, 146, 116, '소리', COLOR.soft, COLOR.text);
  b += t(140, 192, '↑ 아날로그 구간이 컴퓨터 밖에서 시작 — 내부 간섭 구간을 통째로 우회', { size: 8.4, fill: COLOR.fit });
  b += rect(24, 204, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 222, '순서: 후면 단자 → 케이블 정리 → 디지털 경로  ·  항상 웅~·볼륨 비례 쏴아는 다른 갈래', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '내장 단자와 디지털 경로의 잡음 구간',
    W, 240, b,
    '내장 단자는 메인보드 위에서 소리를 아날로그로 바꾼 뒤 케이스 안을 지나 나가서, 그래픽·전원 신호 같은 이웃 잡음이 섞일 자리가 생깁니다. USB 스피커나 모니터 스피커는 디지털인 채로 컴퓨터를 빠져나가 밖에서 변환하므로 그 구간을 건너뜁니다. 접지 쪽 웅 소리나 볼륨에 비례하는 쏴아는 이 그림과 다른 갈래입니다.'
  );
}

function dualVsSingleLines() {
  const W = 640;
  let b = '';
  b += t(24, 24, '코드 줄 수는 세로 픽셀이 정한다 — 듀얼은 옆으로만 늘어남', { weight: 600, size: 12.5 });
  const rows = [
    ['27" QHD 한 대', 75, '세로 1440', COLOR.mute],
    ['27" QHD 두 대', 75, '세로 1440 ← 그대로', COLOR.over],
    ['32" 4K 한 대 (125%)', 90, '세로 1728 상당', COLOR.fit],
    ['27" QHD 세로 한 대', 134, '세로 2560', COLOR.fit],
  ];
  const x0 = 170, k = 2.9;
  rows.forEach(([label, n, sub, c], i) => {
    const y = 42 + i * 34;
    b += t(x0 - 10, y + 17, label, { size: 9, weight: 700, anchor: 'end' });
    b += rect(x0, y + 2, n * k, 24, c, { r: 3 });
    b += t(x0 + n * k - 8, y + 18, `약 ${n}줄`, { size: 8.6, weight: 700, fill: '#fff', anchor: 'end' });
    b += t(x0 + n * k + 10, y + 18, sub, { size: 8.2, fill: c === COLOR.over ? COLOR.over : COLOR.mute, weight: c === COLOR.over ? 700 : 400 });
  });
  b += t(24, 192, '두 대의 값은 줄 수가 아니라 "동시에 보기"(창 하나당 폭 2560px) — 코드가 더 보이길 원하면 세로가 높은 쪽', { size: 8.4, fill: COLOR.text });
  return figure(
    '모니터 구성별 한 화면 코드 줄 수',
    W, 204, b,
    '한 화면에 보이는 코드 줄 수는 세로 픽셀이 정해서, 27인치 QHD를 두 대로 늘려도 한 대와 같은 약 75줄입니다. 32인치 4K를 125%로 쓰면 약 90줄, 27인치 QHD를 세로로 세우면 약 134줄로 늘어납니다. 듀얼의 장점은 줄 수가 아니라 여러 창을 넓게 동시에 보는 데 있습니다.'
  );
}

function oldLaptopTriage() {
  const W = 640;
  let b = '';
  b += t(24, 24, '은퇴 노트북 30초 판정 — 역할 정하기 전에 몸 상태부터', { weight: 600, size: 12.5 });
  const rows = [
    ['배터리가 부풀었나?', '예 → 즉시 사용 중단 · 배터리 분리(또는 서비스센터) — 안전 문제, 예외 없음', COLOR.over, '먼저'],
    ['램·SSD 교체가 되나?', '예 → 램 증설 + SSD 교체로 쾌적 수명 회복 (HDD 시절 노트북은 SSD 하나로 다른 물건)', COLOR.fit, ''],
    ['온보드 램이 이미 모자라나?', '예 → 재생보다 부품·처분 계산이 맞음', COLOR.mute, ''],
  ];
  rows.forEach(([q, a, c, tag], i) => {
    const y = 40 + i * 44;
    b += rect(24, y, 188, 34, COLOR.soft, { r: 6, stroke: COLOR.line });
    b += t(36, y + 21, q, { size: 9.2, weight: 700 });
    if (tag) b += t(206, y + 21, tag, { size: 8, weight: 700, fill: COLOR.over, anchor: 'end' });
    b += `<path d="M214 ${y + 17} L230 ${y + 17}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M225 ${y + 13} L230 ${y + 17} L225 ${y + 21}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    b += rect(236, y, 380, 34, c, { r: 6 });
    b += t(248, y + 21, a, { size: 8.2, weight: 700, fill: '#fff' });
  });
  b += t(24, 186, '통과한 몸 → 자리 정하기: ① 둘째 컴퓨터 · ② 상시 서버 실험 · ③ 부품 장기 · ④ 재생 컴퓨터 · ⑤ 자리 없으면 처분', { size: 8.4, fill: COLOR.text });
  return figure(
    '은퇴 노트북 30초 판정',
    W, 198, b,
    '은퇴한 노트북은 역할을 정하기 전에 몸 상태부터 봅니다. 배터리가 부풀었으면 다른 판단보다 먼저 사용을 멈추고 배터리를 분리합니다. 램·SSD를 바꿀 수 있으면 업그레이드로 쾌적 수명이 돌아오고, 온보드 램이 이미 모자라면 재생보다 부품이나 처분 쪽이 맞습니다.'
  );
}

function tabletSignalPath() {
  const W = 640;
  let b = '';
  b += t(24, 24, '태블릿 보조 화면이 늦는 이유 — 중간에 소프트웨어 단계가 낀다', { weight: 600, size: 12.5 });
  const box = (x, y, w, txt, c, fg) => rect(x, y, w, 30, c, { r: 4, stroke: c === COLOR.soft ? COLOR.line : undefined }) + t(x + w / 2, y + 19, txt, { size: 8.6, weight: 700, fill: fg, anchor: 'middle' });
  const arr = (x, y) => `<path d="M${x} ${y} L${x + 12} ${y}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M${x + 7} ${y - 4} L${x + 12} ${y} L${x + 7} ${y + 4}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
  // 모니터
  b += t(24, 52, '일반 모니터', { size: 9.5, weight: 700, fill: COLOR.fit });
  b += box(24, 60, 90, 'PC', COLOR.soft, COLOR.text);
  b += arr(118, 75);
  b += box(134, 60, 180, '케이블로 영상 신호 직접', COLOR.fit, '#fff');
  b += arr(318, 75);
  b += box(334, 60, 90, '모니터', COLOR.soft, COLOR.text);
  b += t(440, 79, '중간 단계 없음', { size: 8.4, weight: 700, fill: COLOR.fit });
  // 태블릿
  b += t(24, 118, '태블릿', { size: 9.5, weight: 700, fill: COLOR.over });
  b += box(24, 126, 70, 'PC', COLOR.soft, COLOR.text);
  b += arr(98, 141);
  b += box(114, 126, 100, '화면 압축', COLOR.over, '#fff');
  b += arr(218, 141);
  b += box(234, 126, 120, '전송 (유선/무선)', COLOR.over, '#fff');
  b += arr(358, 141);
  b += box(374, 126, 110, '앱이 받아 그림', COLOR.over, '#fff');
  b += arr(488, 141);
  b += box(504, 126, 112, '태블릿 화면', COLOR.soft, COLOR.text);
  b += t(114, 174, '↑ 이 세 칸만큼 지연 — 무선이면 와이파이 사정에 따라 흔들림', { size: 8.4, fill: COLOR.over });
  b += rect(24, 186, 592, 28, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 204, '판정: 눈만 가는 화면(문서·로그·채팅) ✅  ·  커서가 머무는 작업 화면 ⚠️  ·  게임·편집 ❌', { size: 8.6, weight: 700, fill: COLOR.text });
  return figure(
    '모니터와 태블릿의 화면 경로',
    W, 222, b,
    '일반 모니터는 케이블로 영상 신호를 직접 받지만, 태블릿은 컴퓨터가 화면을 압축해 보내고 태블릿 앱이 받아서 그리는 단계를 거칩니다. 이 단계만큼 지연이 생기고 무선이면 더 흔들려서, 보기만 하는 화면에는 잘 맞고 커서로 일하는 화면이나 게임에는 덜 맞습니다.'
  );
}

function hotspotBackgroundEaters() {
  const W = 640;
  let b = '';
  b += t(24, 24, '핫스팟 데이터 순삭의 정체 — 화면 앞이 아니라 "뒤에서 받는 것들"', { weight: 600, size: 12.5 });
  const tasks = ['윈도우 업데이트', '게임 런처 패치', '클라우드 동기화'];
  const style = {
    run: [COLOR.over, '#fff', null],
    wait: [COLOR.soft, COLOR.mute, COLOR.line],
    app: [COLOR.mute, '#fff', null],
  };
  const row = (y, who, rule, states, note, c) => {
    let o = t(24, y + 17, who, { size: 9.5, weight: 700 });
    o += t(24, y + 31, rule, { size: 7.8, fill: COLOR.mute });
    tasks.forEach((tk, i) => {
      const x = 200 + i * 112;
      const [bg, fg, st] = style[states[i]];
      o += rect(x, y + 4, 104, 26, bg, { r: 4, stroke: st || undefined });
      o += t(x + 52, y + 21, tk, { size: 8.2, weight: 700, fill: fg, anchor: 'middle' });
    });
    o += t(540, y + 21, note, { size: 8.6, weight: 700, fill: c });
    return o;
  };
  b += row(40, '폰', '"대량은 와이파이일 때만"에 길들여짐', ['wait', 'wait', 'wait'], '미룸', COLOR.fit);
  b += row(84, '노트북 (기본값)', '핫스팟도 그냥 와이파이로 앎', ['run', 'run', 'run'], '지금 받음', COLOR.over);
  b += row(128, '노트북 + 종량제 지정', '"데이터 통신 연결" 스위치 켬', ['wait', 'app', 'app'], '윈도우는 미룸', COLOR.fit);
  b += rect(24, 172, 592, 30, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 191, '회색 칸 = 앱마다 자동 다운로드 끄기가 따로 — 자주 쓰는 런처·클라우드 앱 한둘만 챙기면 됨', { size: 8.4, fill: COLOR.text });
  return figure(
    '핫스팟에서 데이터를 먹는 것',
    W, 212, b,
    '폰은 대량 다운로드를 와이파이일 때로 미루지만, 노트북은 핫스팟도 일반 와이파이로 알아서 윈도우 업데이트·게임 런처 패치·클라우드 동기화를 바로 받습니다. 그 연결을 종량제(데이터 통신 연결)로 지정하면 윈도우 업데이트 같은 대량 다운로드가 미뤄지고, 게임 런처와 클라우드 앱은 각자 설정에서 자동 다운로드를 따로 끕니다.'
  );
}

function igpuDualGates() {
  const W = 640;
  let b = '';
  b += t(24, 24, '그래픽카드 없이 모니터 두 대 — 관문은 셋, 성능은 마지막', { weight: 600, size: 12.5 });
  const gate = (x, head, q, yes, no, cNo) => {
    let o = rect(x, 40, 184, 54, COLOR.soft, { r: 6, stroke: COLOR.line });
    o += t(x + 92, 60, head, { size: 9.5, weight: 700, anchor: 'middle' });
    o += t(x + 92, 78, q, { size: 8.2, fill: COLOR.mute, anchor: 'middle' });
    o += `<path d="M${x + 46} 94 L${x + 46} 110 M${x + 138} 94 L${x + 138} 110" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    o += rect(x, 112, 90, 44, COLOR.fit, { r: 4 });
    o += rect(x + 94, 112, 90, 44, cNo, { r: 4 });
    yes.forEach((ln, i) => { o += t(x + 45, 130 + i * 13, ln, { size: 8, weight: 700, fill: '#fff', anchor: 'middle' }); });
    no.forEach((ln, i) => { o += t(x + 139, 130 + i * 13, ln, { size: 8, weight: 700, fill: '#fff', anchor: 'middle' }); });
    return o;
  };
  b += gate(24, '① 내장그래픽이 있나', '인텔 F 모델은 없음', ['있음', '→ ②로'], ['없음', '→ 출력 불가'], COLOR.over);
  b += gate(228, '② 보드 뒷면 영상 단자', 'HDMI·DP 등이 2개 이상?', ['2개 이상', '→ ③으로'], ['1개', '→ 우회로 검토'], COLOR.mute);
  b += gate(432, '③ 무엇에 쓰나', '코딩·사무·영상 시청?', ['예', '→ 충분'], ['게임·LLM', '→ 연산 문제'], COLOR.mute);
  b += `<path d="M210 67 L226 67" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M414 67 L430 67" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
  b += t(24, 180, '③의 "연산 문제"는 화면 두 대를 띄우는 것과 별개 — 출력 수는 ①·②가 정합니다', { size: 8.4, fill: COLOR.text });
  return figure(
    '내장그래픽 듀얼 모니터 확인 순서',
    W, 192, b,
    '그래픽카드 없이 모니터 두 대를 쓰려면 먼저 CPU에 내장그래픽이 있는지(인텔 F 모델은 없음), 다음으로 메인보드 뒷면 영상 단자가 2개 이상인지 확인합니다. 코딩·사무·영상 시청이라면 성능은 충분하고, 게임이나 로컬 LLM은 출력이 아니라 연산 성능의 문제라 별개입니다.'
  );
}

function wslVsDualboot() {
  const W = 640;
  let b = '';
  b += t(24, 24, 'WSL2와 듀얼부팅 — "한 화면에 같이"냐 "재부팅으로 하나씩"이냐', { weight: 600, size: 12.5 });
  // WSL
  b += rect(24, 40, 286, 150, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 58, 'WSL2', { size: 10, weight: 700, fill: COLOR.fit });
  b += rect(40, 68, 254, 88, '#fff', { r: 4, stroke: COLOR.line });
  b += t(52, 84, '윈도우', { size: 8.6, weight: 700, fill: COLOR.mute });
  b += rect(52, 92, 108, 52, COLOR.mute, { r: 4 });
  b += t(106, 116, '윈도우 앱', { size: 8.6, weight: 700, fill: '#fff', anchor: 'middle' });
  b += t(106, 130, '(IDE·브라우저)', { size: 7.6, fill: '#fff', anchor: 'middle' });
  b += rect(174, 92, 108, 52, COLOR.fit, { r: 4 });
  b += t(228, 116, '리눅스 커널', { size: 8.6, weight: 700, fill: '#fff', anchor: 'middle' });
  b += t(228, 130, '터미널·도커·CUDA', { size: 7.6, fill: '#fff', anchor: 'middle' });
  b += t(36, 176, '부팅 전환 없음 — 동시에 씀', { size: 8.6, weight: 700, fill: COLOR.fit });
  // 듀얼부팅
  b += rect(330, 40, 286, 150, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(342, 58, '듀얼부팅', { size: 10, weight: 700, fill: COLOR.over });
  b += rect(346, 72, 80, 30, COLOR.soft, { r: 4, stroke: COLOR.line });
  b += t(386, 91, '부팅 메뉴', { size: 8.4, weight: 700, anchor: 'middle' });
  b += `<path d="M426 80 L456 74" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M426 94 L456 112" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
  b += rect(458, 62, 140, 26, COLOR.mute, { r: 4 });
  b += t(528, 79, '윈도우만', { size: 8.6, weight: 700, fill: '#fff', anchor: 'middle' });
  b += rect(458, 100, 140, 26, COLOR.over, { r: 4 });
  b += t(528, 117, '리눅스만', { size: 8.6, weight: 700, fill: '#fff', anchor: 'middle' });
  b += t(346, 146, 'SSD를 두 OS가 나눠 가짐', { size: 8, fill: COLOR.mute });
  b += rect(346, 152, 120, 10, COLOR.mute, { r: 2 }) + rect(468, 152, 130, 10, COLOR.over, { r: 2 });
  b += t(342, 182, '전환 = 재부팅 · 부트로더 관리 필요', { size: 8.6, weight: 700, fill: COLOR.over });
  b += t(24, 206, '듀얼부팅(또는 별도 기기 단독 설치)이 맞는 자리: 하드웨어 직접 제어 · USB 장치 직결이 일상 · 리눅스 데스크톱 자체가 목적', { size: 8.2, fill: COLOR.text });
  return figure(
    'WSL2와 듀얼부팅의 구조',
    W, 216, b,
    'WSL2는 윈도우 안에서 리눅스 커널을 함께 돌려, 윈도우 앱과 리눅스 터미널·도커를 한 화면에서 동시에 씁니다. 듀얼부팅은 부팅할 때 하나를 골라 그 OS만 쓰고, 바꾸려면 재부팅해야 하며 SSD도 나눠 갖습니다. 하드웨어 직접 제어, USB 장치 직결, 리눅스 데스크톱 자체가 목적일 때만 듀얼부팅이나 별도 기기 단독 설치가 맞습니다.'
  );
}

function devSsdPriority() {
  const W = 640;
  let b = '';
  b += t(24, 24, '개발용 SSD — 스펙표 글자 크기와 실제 중요도는 반대 순서', { weight: 600, size: 12.5 });
  const rows = [
    ['용량', '가장 중요 — 로컬 LLM 겸용이면 1TB 이상', 4, COLOR.fit],
    ['DRAM 유무', '오래 쓰거나 가득 찰 때의 지속 성능', 3, COLOR.fit],
    ['TLC / QLC', '수명 · 쓰기 안정성', 2, COLOR.mute],
    ['순차 속도 · Gen5', '큰 파일 복사에서만 — 개발 체감 거의 없음', 1, COLOR.over],
  ];
  const x0 = 150, unit = 70;
  rows.forEach(([k, d, n, c], i) => {
    const y = 42 + i * 36;
    b += t(x0 - 10, y + 17, k, { size: 9.5, weight: 700, anchor: 'end' });
    b += rect(x0, y + 2, n * unit, 24, c, { r: 3 });
    b += t(x0 + n * unit + 10, y + 18, d, { size: 8.4, fill: COLOR.text });
  });
  b += t(x0, 196, '막대 = 개발 작업에서 체감되는 중요도 (순서 비교용) · 결론: Gen4 TLC + DRAM 있는 1TB 이상이면 충분', { size: 8.2, fill: COLOR.mute });
  return figure(
    '개발용 SSD 고르는 중요도 순서',
    W, 208, b,
    '개발용 SSD는 용량이 가장 중요하고, 그다음이 DRAM 유무, TLC와 QLC 순입니다. 스펙표에 크게 적힌 순차 속도와 Gen5는 큰 파일을 복사할 때만 차이가 나서 개발 체감은 거의 없습니다. Gen4 TLC에 DRAM이 있는 1TB 이상이면 충분합니다.'
  );
}

function miniPcHeatVerdict() {
  const W = 640;
  let b = '';
  b += t(24, 24, '미니PC가 뜨거울 때 — 온도가 아니라 "같이 나타나는 증상"으로', { weight: 600, size: 12.5 });
  const rows = [
    ['뜨겁다 + 동작은 멀쩡', '대개 정상 — 작은 몸의 기본값', COLOR.fit],
    ['뜨겁다 + 느려짐·팬 최대 지속', '열이 처리 용량을 넘는 신호 → 아래 순서로 점검', COLOR.mute],
    ['뜨겁다 + 저절로 꺼짐', '보호 동작 — 방치 말고 배치·청소부터 바로', COLOR.over],
  ];
  rows.forEach(([a, v, c], i) => {
    const y = 40 + i * 34;
    b += rect(24, y, 210, 26, COLOR.soft, { r: 4, stroke: COLOR.line });
    b += t(36, y + 17, a, { size: 9, weight: 700 });
    b += `<path d="M238 ${y + 13} L256 ${y + 13}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M251 ${y + 9} L256 ${y + 13} L251 ${y + 17}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    b += rect(262, y, 354, 26, c, { r: 4 });
    b += t(274, y + 17, v, { size: 8.8, weight: 700, fill: '#fff' });
  });
  b += t(24, 162, '처방 순서', { size: 9.5, weight: 700 });
  const steps = [['① 배치', '갇힌 자리 탈출 · 사방 틈'], ['② 먼지', '작은 통풍구 하나가 소중'], ['③ 부하', '체급 넘는 용도면 기대치 조정']];
  steps.forEach(([h, sub], i) => {
    const x = 24 + i * 200;
    b += rect(x, 170, 184, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
    b += t(x + 92, 186, h, { size: 9.5, weight: 700, anchor: 'middle' });
    b += t(x + 92, 201, sub, { size: 8, fill: COLOR.mute, anchor: 'middle' });
    if (i < 2) b += `<path d="M${x + 186} 190 L${x + 198} 190" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
  });
  return figure(
    '미니PC 발열 판정',
    W, 222, b,
    '미니PC가 만지면 뜨거워도 동작이 멀쩡하면 대개 정상입니다. 뜨거우면서 느려지거나 팬이 계속 최대로 돌면 열이 처리 용량을 넘는 신호이고, 저절로 꺼지면 보호 동작이라 바로 손봐야 합니다. 점검은 배치, 먼지, 부하 순서로 합니다.'
  );
}

function turnOffTwoPaths() {
  const W = 640;
  let b = '';
  b += t(24, 24, '보조 모니터를 끄는 두 경로 — 윈도우에게 어떻게 보이나', { weight: 600, size: 12.5 });
  const box = (x, y, w, txt, sub, c, fg) => {
    let o = rect(x, y, w, 46, c, { r: 6, stroke: c === COLOR.soft ? COLOR.line : undefined });
    o += t(x + w / 2, y + 20, txt, { size: 9, weight: 700, fill: fg, anchor: 'middle' });
    if (sub) o += t(x + w / 2, y + 35, sub, { size: 7.8, fill: fg === '#fff' ? '#fff' : COLOR.mute, anchor: 'middle' });
    return o;
  };
  const arr = (x, y) => `<path d="M${x} ${y} L${x + 14} ${y}" stroke="${COLOR.mute}" stroke-width="1.8"/><path d="M${x + 9} ${y - 4} L${x + 14} ${y} L${x + 9} ${y + 4}" fill="none" stroke="${COLOR.mute}" stroke-width="1.8"/>`;
  const row = (y, head, c, cells) => {
    let o = t(24, y - 6, head, { size: 9, weight: 700, fill: c });
    let x = 24;
    cells.forEach(([w, txt, sub, cc, fg], i) => {
      o += box(x, y, w, txt, sub, cc, fg);
      if (i < cells.length - 1) o += arr(x + w + 2, y + 23);
      x += w + 20;
    });
    return o;
  };
  b += row(52, '모니터 전원 버튼으로 끄기', COLOR.over, [
    [130, '전원 버튼', '모니터 쪽에서 뚝', COLOR.soft, COLOR.text],
    [150, '"화면이 사라졌다"', '연결 방식에 따라 (DP 계열 흔함)', COLOR.over, '#fff'],
    [130, '창 대피', '메인까지 바뀌기도', COLOR.over, '#fff'],
    [122, '켤 때 손으로 복구', '창 위치 되돌리기', COLOR.mute, '#fff'],
  ]);
  b += row(132, '디스플레이 설정에서 끄기 (정답 경로)', COLOR.fit, [
    [130, '"1에만 표시"', '다중 디스플레이 항목', COLOR.soft, COLOR.text],
    [150, '윈도우가 알고 정리', '갑작스런 실종이 아님', COLOR.fit, '#fff'],
    [130, '신호 끊긴 모니터', '스스로 절전으로', COLOR.fit, '#fff'],
    [122, '"확장"으로 복귀', '배치는 대개 기억', COLOR.fit, '#fff'],
  ]);
  b += t(24, 200, '단축키 Win+P가 같은 전환의 지름길 — 메뉴 구성은 모니터 조합에 따라 다르게 보일 수 있음', { size: 8.4, fill: COLOR.text });
  return figure(
    '보조 모니터를 끄는 두 경로',
    W, 210, b,
    '모니터 전원 버튼으로 끄면 연결 방식에 따라 윈도우가 화면이 사라진 것으로 보고 창을 옮기거나 메인 모니터를 바꿀 수 있습니다. 디스플레이 설정에서 "1에만 표시"를 고르면 윈도우가 알고 정리하므로, 신호가 끊긴 모니터는 스스로 절전으로 들어가고 "확장"으로 되돌리면 배치가 대개 그대로 돌아옵니다.'
  );
}

function glareMatteReflect() {
  const W = 640;
  let b = '';
  b += t(24, 24, '같은 창문 빛이 두 코팅에서 — 상으로 맺히나, 흩어지나', { weight: 600, size: 12.5 });
  const panel = (px, head, sub, scatter, c, note) => {
    let o = rect(px, 38, 286, 150, COLOR.soft, { r: 6, stroke: COLOR.line });
    o += t(px + 12, 56, head, { size: 9.5, weight: 700, fill: c });
    o += t(px + 12, 70, sub, { size: 8, fill: COLOR.mute });
    // 창문
    o += rect(px + 20, 88, 40, 30, '#fff', { r: 2, stroke: COLOR.line });
    o += `<line x1="${px + 40}" y1="88" x2="${px + 40}" y2="118" stroke="${COLOR.line}"/><line x1="${px + 20}" y1="103" x2="${px + 60}" y2="103" stroke="${COLOR.line}"/>`;
    o += t(px + 40, 132, '창문·조명', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
    // 화면 표면
    o += rect(px + 236, 80, 10, 90, c, { r: 2 });
    o += t(px + 241, 180, '화면', { size: 7.6, fill: COLOR.mute, anchor: 'middle' });
    // 입사광
    o += `<path d="M${px + 62} 100 L${px + 234} 120" stroke="${COLOR.accent}" stroke-width="2"/>`;
    if (!scatter) {
      o += `<path d="M${px + 234} 122 L${px + 120} 156" stroke="${COLOR.accent}" stroke-width="2"/>`;
      o += t(px + 112, 166, '그대로 반사 → 상이 맺힘', { size: 8, weight: 700, fill: COLOR.accent, anchor: 'end' });
    } else {
      [[150, 92], [140, 120], [150, 150], [180, 160], [170, 80]].forEach(([x, y]) => {
        o += `<path d="M${px + 234} 122 L${px + x} ${y}" stroke="${COLOR.accent}" stroke-width="1.2" opacity="0.55"/>`;
      });
      o += t(px + 132, 176, '흩어짐 → 뿌옇게 뭉개짐', { size: 8, weight: 700, fill: COLOR.accent, anchor: 'end' });
    }
    o += t(px + 12, 84, note, { size: 7.8, fill: COLOR.text });
    return o;
  };
  b += panel(24, '글레어(광택)', '검정 깊고 색 또렷', false, COLOR.over, '');
  b += panel(330, '논글레어(무광)', '아주 약간 뿌연 인상 (코팅마다 다름)', true, COLOR.fit, '');
  b += t(24, 206, '다크 테마처럼 화면이 어두울수록 반사가 잘 보임 → 코드와 반사상 사이 "초점 경쟁" — 판정 기준은 패널이 아니라 방', { size: 8.4, fill: COLOR.text });
  return figure(
    '글레어와 논글레어의 반사',
    W, 216, b,
    '글레어 화면은 표면이 매끈해 창문이나 조명 빛이 그대로 반사되어 상으로 맺힙니다. 논글레어 화면은 표면이 미세하게 거칠어 반사가 흩어지므로 비침이 뿌옇게 뭉개집니다. 다크 테마처럼 화면이 어두울수록 반사가 잘 보이기 때문에, 어느 코팅이 맞는지는 방의 빛 조건이 정합니다.'
  );
}

function usbPortPowerClass() {
  const W = 640;
  let b = '';
  b += t(24, 24, 'PC USB 포트로 폰 충전이 느린 이유 — 전원의 체급이 다릅니다', { weight: 600, size: 12.5 });
  const x0 = 170, k = 6; // 1W = 6px (눈금은 대략)
  b += `<line x1="${x0}" y1="40" x2="${x0}" y2="150" stroke="${COLOR.line}"/>`;
  const row = (y, label, sub, from, to, c, txt) => {
    let o = t(x0 - 10, y + 14, label, { size: 9, weight: 700, anchor: 'end' });
    o += t(x0 - 10, y + 27, sub, { size: 7.6, fill: COLOR.mute, anchor: 'end' });
    o += rect(x0, y + 2, to * k, 22, c, { r: 3 });
    o += t(x0 + to * k + 8, y + 17, txt, { size: 8.6, weight: 700, fill: c === COLOR.soft ? COLOR.text : c });
    return o;
  };
  b += rect(x0, 46, 2.5 * k, 22, COLOR.mute, { r: 2 });
  b += t(x0 - 10, 60, '구형 규격 포트', { size: 9, weight: 700, anchor: 'end' });
  b += t(x0 + 2.5 * k + 8, 61, '약 2.5W', { size: 8.6, weight: 700, fill: COLOR.mute });
  b += row(76, '이후 규격 포트', '보드·포트에 따라', 2.5, 9, COLOR.mute, '한 자릿수 W대');
  b += row(112, '전용 고속 충전기', '폰·충전기 조합에 따라', 15, 65, COLOR.fit, '수십 W');
  b += rect(24, 160, 592, 40, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 177, '→ PC 포트는 "자리 지킴·비상용" 체급 — 느린 건 고장이 아니라 설계', { size: 8.8, weight: 700 });
  b += t(36, 192, '막대 길이는 체급 비교용 개략 — 정확한 값은 포트 규격·보드·충전기마다 다릅니다', { size: 8, fill: COLOR.mute });
  return figure(
    'USB 포트와 충전기의 전력 체급',
    W, 210, b,
    '컴퓨터의 USB 포트는 구형 규격 기준 약 2.5W, 이후 규격도 한 자릿수 W 수준을 곁들여 주는 정도라, 수십 W를 내는 전용 고속 충전기와는 체급이 다릅니다. 그래서 PC 포트 충전은 느린 것이 정상이고, 자리를 지키며 조금씩 채우는 용도로 맞습니다.'
  );
}

function lastYearLaptopFlow() {
  const W = 640;
  let b = '';
  b += t(24, 24, '작년 모델 판정 — 연식이 아니라 순서대로 세 관문', { weight: 600, size: 12.5 });
  const box = (x, y, w, h, head, sub, c, fg) => {
    let o = rect(x, y, w, h, c, { r: 6, stroke: c === COLOR.soft ? COLOR.line : undefined });
    o += t(x + w / 2, y + 20, head, { size: 9.5, weight: 700, fill: fg, anchor: 'middle' });
    if (sub) o += t(x + w / 2, y + 36, sub, { size: 8, fill: fg === '#fff' ? '#fff' : COLOR.mute, anchor: 'middle' });
    return o;
  };
  const arrow = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${COLOR.mute}" stroke-width="1.6"/><circle cx="${x2}" cy="${y2}" r="2.6" fill="${COLOR.mute}"/>`;
  b += box(24, 42, 176, 46, '① 사양 기준 충족?', '램·화면·SSD — 연도를 안 탐', COLOR.soft, COLOR.text);
  b += box(232, 42, 176, 46, '② 구형 신품 확인 셋', '제조일(배터리)·보증 시작·규격', COLOR.soft, COLOR.text);
  b += box(440, 42, 176, 46, '③ 새 세대 규격 변화가', '내 용도에 실질인가?', COLOR.soft, COLOR.text);
  b += arrow(200, 65, 228, 65) + arrow(408, 65, 436, 65);
  b += t(214, 58, '예', { size: 8, weight: 700, fill: COLOR.fit, anchor: 'middle' });
  b += t(422, 58, '통과', { size: 8, weight: 700, fill: COLOR.fit, anchor: 'middle' });
  b += arrow(112, 88, 112, 116);
  b += t(120, 106, '아니오', { size: 8, weight: 700, fill: COLOR.over });
  b += box(24, 120, 176, 40, '거름 — 연식과 무관', null, COLOR.over, '#fff');
  b += arrow(320, 88, 320, 116);
  b += t(328, 106, '개봉 후', { size: 8, weight: 700, fill: COLOR.mute });
  b += box(232, 120, 176, 40, '배터리 리포트 · 구매 증빙 보관', null, COLOR.mute, '#fff');
  b += arrow(490, 88, 490, 116) + arrow(566, 88, 566, 116);
  b += t(482, 106, '아니오', { size: 8, weight: 700, fill: COLOR.fit, anchor: 'end' });
  b += t(574, 106, '예', { size: 8, weight: 700, fill: COLOR.accent });
  b += box(440, 120, 96, 40, '작년 모델 OK', null, COLOR.fit, '#fff');
  b += box(540, 120, 76, 40, '최신 쪽', null, COLOR.accent, '#fff');
  b += t(24, 184, '전시품·리퍼는 이 흐름 밖 — 신품이 아니라 중고에 준해 확인하는 물건', { size: 8.4, fill: COLOR.text });
  return figure(
    '작년 노트북 판정 흐름',
    W, 196, b,
    '작년 모델은 먼저 램·화면·SSD 사양 기준을 충족하는지로 거르고, 통과하면 제조일·보증 시작 시점·규격 세대를 확인합니다. 마지막으로 새 세대의 규격 변화가 내 용도에 실질적일 때만 최신 모델 쪽이 낫습니다. 전시품과 리퍼는 중고에 준해 따로 확인합니다.'
  );
}

function usedGpuLoadCurve() {
  const W = 640;
  let b = '';
  b += t(24, 24, '중고 그래픽카드 부하 테스트 — 몇 분 뒤 곡선의 모양을 봅니다', { weight: 600, size: 12.5 });
  const panel = (px, head, tempPts, clockPts, c, note1, note2) => {
    let o = rect(px, 38, 286, 150, COLOR.soft, { r: 6, stroke: COLOR.line });
    o += t(px + 12, 56, head, { size: 9.5, weight: 700, fill: c });
    o += `<line x1="${px + 14}" y1="160" x2="${px + 276}" y2="160" stroke="${COLOR.line}"/>`;
    o += t(px + 14, 174, '부하 시작', { size: 7.6, fill: COLOR.mute });
    o += t(px + 276, 174, '몇 분 뒤', { size: 7.6, fill: COLOR.mute, anchor: 'end' });
    o += `<polyline points="${tempPts.map(([x, y]) => `${px + x},${y}`).join(' ')}" fill="none" stroke="${c}" stroke-width="2.4"/>`;
    o += `<polyline points="${clockPts.map(([x, y]) => `${px + x},${y}`).join(' ')}" fill="none" stroke="${COLOR.mute}" stroke-width="1.8" stroke-dasharray="5 4"/>`;
    o += t(px + 12, 72, note1, { size: 8, weight: 700, fill: c });
    o += t(px + 12, 86, note2, { size: 8, fill: COLOR.mute });
    return o;
  };
  b += panel(24, '정상', [[14, 150], [50, 128], [90, 112], [130, 104], [170, 101], [276, 100]], [[14, 132], [276, 132]], COLOR.fit, '온도: 오르다가 어느 선에서 멈춤', '클럭(점선): 높게 유지');
  b += panel(330, '의심 — 서멀·팬 노후', [[14, 150], [60, 126], [110, 106], [160, 92], [210, 82], [276, 72]], [[14, 132], [150, 132], [175, 140], [200, 136], [225, 146], [250, 142], [276, 152]], COLOR.over, '온도: 계속 오르기만 함', '클럭(점선): 온도와 함께 뚝뚝 떨어짐');
  b += t(24, 206, '실선 = 온도 · 점선 = 클럭(사용률) — 정확한 온도 한계는 모델마다 다르니 숫자보다 "멈추느냐"를 봅니다', { size: 8.4, fill: COLOR.text });
  return figure(
    '중고 그래픽카드 부하 테스트 곡선',
    W, 216, b,
    '부하를 걸고 몇 분 지켜보면, 정상 카드는 온도가 오르다가 어느 선에서 멈추고 클럭도 높게 유지됩니다. 서멀이나 팬이 노후한 카드는 온도가 계속 오르기만 하고, 클럭이 온도와 함께 떨어집니다. 온도 한계는 모델마다 달라 숫자보다 곡선이 멈추는지를 보는 편이 정확합니다.'
  );
}

function ramHeatsinkAirflow() {
  const W = 640;
  let b = '';
  b += t(24, 24, '램 열을 치우는 건 방열판이 아니라 지나가는 공기', { weight: 600, size: 12.5 });
  const cx = [210, 430], cy = [62, 128];
  b += t(cx[0] + 100, 50, '방열판 없음 (민짜)', { size: 9, weight: 700, anchor: 'middle' });
  b += t(cx[1] + 100, 50, '방열판 후부착', { size: 9, weight: 700, anchor: 'middle' });
  b += t(196, cy[0] + 30, '케이스 기류 약함', { size: 9, weight: 700, anchor: 'end' });
  b += t(196, cy[1] + 30, '케이스 기류 좋음', { size: 9, weight: 700, anchor: 'end' });
  const cell = (x, y, head, sub, c) => {
    let o = rect(x, y, 200, 56, c, { r: 6 });
    o += t(x + 100, y + 24, head, { size: 9.5, weight: 700, fill: '#fff', anchor: 'middle' });
    o += t(x + 100, y + 42, sub, { size: 8.2, fill: '#fff', anchor: 'middle' });
    return o;
  };
  b += cell(cx[0], cy[0], '열이 제자리에 머묾', '바람이 없으니 갈 곳이 없음', COLOR.over);
  b += cell(cx[1], cy[0], '넓게 펴졌지만 여전히 머묾', '"효과가 없진 않은데 크지도 않다"', COLOR.over);
  b += cell(cx[0], cy[1], '바람으로 충분히 식음', '정격 순정램은 이렇게 설계됨', COLOR.fit);
  b += cell(cx[1], cy[1], '차이가 작음', '이미 바람이 일을 하고 있음', COLOR.mute);
  b += t(24, 210, '→ 램 온도가 걱정이면 방열판 쇼핑보다 케이스 팬 배치·먼지 청소가 먼저 (세로로 내려가는 쪽이 효과가 큼)', { size: 8.6, fill: COLOR.text });
  return figure(
    '램 방열판과 케이스 기류',
    W, 222, b,
    '방열판은 열을 넓게 펴 줄 뿐이고, 최종적으로 열을 치우는 것은 케이스 안을 지나가는 공기입니다. 기류가 약하면 방열판을 붙여도 열이 머물고, 기류가 좋으면 방열판 없는 순정램도 충분히 식습니다. 그래서 램 온도가 걱정될 때는 케이스 팬 배치와 먼지 청소가 먼저입니다.'
  );
}

function ssdHeatShortVsLong() {
  const W = 640;
  let b = '';
  b += t(24, 24, 'SSD 열은 "얼마나 오래 쉬지 못하나"로 쌓입니다', { weight: 600, size: 12.5 });
  const panel = (px, head, sub, pts, c, note, label) => {
    let o = rect(px, 38, 286, 132, COLOR.soft, { r: 6, stroke: COLOR.line });
    o += t(px + 12, 56, head, { size: 9.5, weight: 700 });
    o += t(px + 12, 70, sub, { size: 8, fill: COLOR.mute });
    o += rect(px + 10, 80, 266, 14, COLOR.over, { r: 2 });
    if (label) o += t(px + 270, 91, '제한 구간 (대개 70~80도대, 모델마다 다름)', { size: 7.4, weight: 700, fill: '#fff', anchor: 'end' });
    o += `<polyline points="${pts.map(([x, y]) => `${px + x},${y}`).join(' ')}" fill="none" stroke="${c}" stroke-width="2.4"/>`;
    o += t(px + 12, 162, note, { size: 8.2, fill: COLOR.text });
    return o;
  };
  const saw = [];
  for (let i = 0; i <= 12; i++) saw.push([14 + i * 21, i % 2 ? 128 : 144]);
  b += panel(24, '짧은 읽기·쓰기의 반복', '부팅·앱 실행·npm install·빌드', saw, COLOR.fit, '일하고 쉬기를 반복 → 열이 쌓이기 전에 식음', true);
  b += panel(330, '연속 대용량', '수십 GB 복사·모델 파일 여러 개 받기', [[14, 146], [60, 130], [110, 112], [160, 98], [200, 90], [230, 88], [276, 88]], COLOR.over, '쉬지 못함 → 제한 구간 도달 → 속도를 스스로 낮춤');
  b += t(330 + 214, 128, '제한 구간 도달 → 속도 하락', { size: 8, weight: 700, fill: COLOR.over, anchor: 'middle' });
  // 세대
  const gens = [
    ['Gen3', '대개 불필요', COLOR.fit],
    ['Gen4', '가벼운 사용 불필요 · 보드 방열판이면 대개 충분', COLOR.mute],
    ['Gen5', '방열판 전제 — 사실상 필수', COLOR.over],
  ];
  let x = 24;
  const ws = [130, 300, 158];
  gens.forEach(([g, d, c], i) => {
    b += rect(x, 182, ws[i], 26, c, { r: 4 });
    b += t(x + 10, 199, g, { size: 9, weight: 700, fill: '#fff' });
    b += t(x + 46, 199, d, { size: 8.2, fill: '#fff' });
    x += ws[i] + 4;
  });
  return figure(
    'SSD 발열이 쌓이는 조건',
    W, 218, b,
    '부팅이나 빌드처럼 짧은 읽기·쓰기는 중간중간 쉬기 때문에 열이 쌓이기 전에 식습니다. 수십 GB를 연속으로 복사하면 컨트롤러가 쉬지 못해 온도가 제한 구간에 닿고, SSD가 스스로 속도를 낮춥니다. 방열판 필요성은 세대에 따라 Gen3는 대개 불필요, Gen4는 보드 방열판이면 대개 충분, Gen5는 사실상 필수입니다.'
  );
}

function lifespanResetOrNot() {
  const W = 640;
  let b = '';
  b += t(24, 24, '노트북 "수명"의 정체 — 되돌릴 수 있는 노화와 없는 신호', { weight: 600, size: 12.5 });
  const rows = [
    ['배터리', '충전 반복으로 닳음', '교체·거치로 리셋', COLOR.fit],
    ['램·SSD (교체형)', '요즘 기준으로 모자라짐', '업그레이드로 연장', COLOR.fit],
    ['램 (온보드)', '요즘 기준으로 모자라짐', '산 그대로가 끝', COLOR.over],
    ['냉각', '먼지·굳은 써멀', '청소·재도포로 리셋', COLOR.fit],
  ];
  rows.forEach(([part, why, fix, c], i) => {
    const y = 42 + i * 34;
    b += rect(24, y, 112, 26, COLOR.soft, { r: 4, stroke: COLOR.line });
    b += t(80, y + 17, part, { size: 9, weight: 700, anchor: 'middle' });
    b += t(146, y + 17, why, { size: 8.6, fill: COLOR.mute });
    b += `<path d="M262 ${y + 13} L284 ${y + 13}" stroke="${COLOR.mute}" stroke-width="1.6"/><path d="M279 ${y + 9} L284 ${y + 13} L279 ${y + 17}" fill="none" stroke="${COLOR.mute}" stroke-width="1.6"/>`;
    b += rect(292, y, 120, 26, c, { r: 4 });
    b += t(352, y + 17, fix, { size: 8.6, weight: 700, fill: '#fff', anchor: 'middle' });
  });
  // 진짜 교체 신호
  b += rect(432, 42, 184, 128, COLOR.soft, { r: 6, stroke: COLOR.over });
  b += t(444, 60, '관리로 안 되는 진짜 신호', { size: 9.5, weight: 700, fill: COLOR.over });
  ['① OS·보안 업데이트 종료', '② 수리비 > 잔존 가치', '③ 온보드 램의 한계', '④ 필요 자체가 바뀜'].forEach((s2, i) => {
    b += t(444, 82 + i * 22, s2, { size: 8.8, fill: COLOR.text });
  });
  b += t(24, 192, '초록 칸이 많을수록 "오래돼서 느리다"는 대개 관리·용량 문제 — 교체 전에 되돌릴 수 있는 것부터', { size: 8.4, fill: COLOR.text });
  return figure(
    '노트북 부품별로 되돌릴 수 있는 노화',
    W, 204, b,
    '배터리와 냉각은 교체나 청소로 되돌릴 수 있고, 램과 SSD는 교체가 되는 모델이면 업그레이드로 늘릴 수 있습니다. 온보드 램은 산 그대로가 끝입니다. 관리로 해결되지 않는 진짜 교체 신호는 OS 지원 종료, 수리비가 잔존 가치를 넘을 때, 온보드 램의 한계, 필요 자체가 바뀌었을 때입니다.'
  );
}

function laptopCodeLines() {
  const W = 640;
  let b = '';
  b += t(24, 24, '한 화면의 코드 줄 수 — 선명함(PPI)이 아니라 배율 뒤의 작업 영역이 정합니다', { weight: 600, size: 12 });
  const rows = [
    ['13.6" 2560×1664', 43, 225, '200%', COLOR.over],
    ['14" 2880×1800', 47, 243, '200%', COLOR.over],
    ['14" 1920×1200', 50, 162, '125%', COLOR.mute],
    ['15.6" 1920×1080', 56, 141, '100%', COLOR.mute],
    ['16" 2560×1600', 67, 189, '125%', COLOR.fit],
  ];
  const x0 = 150, k = 4.8;
  b += t(x0, 46, '코드 줄 (14px · 줄 높이 19px)', { size: 8, fill: COLOR.mute });
  b += t(616, 46, 'PPI · 흔한 배율', { size: 8, fill: COLOR.mute, anchor: 'end' });
  rows.forEach(([label, n, ppi, scale, c], i) => {
    const y = 56 + i * 30;
    b += t(x0 - 10, y + 15, label, { size: 9, weight: 700, anchor: 'end' });
    b += rect(x0, y + 2, n * k, 20, c, { r: 3 });
    b += t(x0 + n * k - 8, y + 16, `${n}줄`, { size: 9, weight: 700, fill: '#fff', anchor: 'end' });
    b += t(616, y + 16, `${ppi} · ${scale}`, { size: 9, fill: ppi >= 220 ? COLOR.over : COLOR.text, weight: ppi >= 220 ? 700 : 400, anchor: 'end' });
  });
  b += t(x0, 218, 'PPI가 가장 높은 위 두 줄이 코드는 가장 적게 보임 — 200% 배율이면 작업 영역이 가로·세로 각각 절반', { size: 8.4, fill: COLOR.text });
  return figure(
    '노트북 화면 크기별 코드 줄 수',
    W, 230, b,
    '같은 글꼴 기준으로 한 화면에 들어가는 코드 줄 수입니다. 13.6인치와 14인치 고해상도는 화면이 가장 선명하지만 보통 200% 배율로 쓰기 때문에 작업 영역이 좁아 코드가 가장 적게 보입니다. 16인치 2560×1600을 125%로 쓰면 가장 많이 보입니다.'
  );
}

function sleepWindowEvac() {
  const W = 640;
  let b = '';
  b += t(24, 24, '절전 복귀 후 창 몰림 — "꺼짐"이 "뽑힘"으로 보이는 순간', { weight: 600, size: 12.5 });
  const mon = (x, y, alive) => alive
    ? rect(x, y, 82, 52, COLOR.soft, { r: 3, stroke: COLOR.line })
    : `<rect x="${x}" y="${y}" width="82" height="52" fill="none" rx="3" stroke="${COLOR.line}" stroke-dasharray="4 3"/>`;
  const win = (x, y, label, c) => rect(x, y, 30, 20, c, { r: 2 }) + t(x + 15, y + 14, label, { size: 8, weight: 700, fill: '#fff', anchor: 'middle' });
  const panel = (px, head, sub, m2alive, bOnLeft, m2note) => {
    let o = t(px, 52, head, { size: 9.5, weight: 700 });
    o += t(px, 66, sub, { size: 8, fill: COLOR.mute });
    o += mon(px, 80, true);
    o += mon(px + 92, 80, m2alive);
    o += t(px + 41, 146, '화면 1', { size: 8, fill: COLOR.mute, anchor: 'middle' });
    o += t(px + 133, 146, '화면 2', { size: 8, fill: COLOR.mute, anchor: 'middle' });
    o += win(px + 8, 88, 'A', COLOR.fit);
    if (bOnLeft) o += win(px + 44, 104, 'B', COLOR.accent);
    else o += win(px + 100, 88, 'B', COLOR.accent);
    if (m2note) o += t(px + 133, 110, m2note, { size: 8, weight: 700, fill: COLOR.over, anchor: 'middle' });
    return o;
  };
  b += panel(24, '① 평소', '창 A는 화면 1, B는 화면 2', true, false, '');
  b += panel(232, '② 모니터 꺼짐', '윈도우: "화면 2가 뽑혔다"', false, true, '없음');
  b += panel(440, '③ 복귀', '화면 2는 돌아왔지만 B는 이사 끝', true, true, '빈 화면');
  b += `<path d="M206 106 L226 106" stroke="${COLOR.mute}" stroke-width="2"/><path d="M220 101 L226 106 L220 111" fill="none" stroke="${COLOR.mute}" stroke-width="2"/>`;
  b += `<path d="M414 106 L434 106" stroke="${COLOR.mute}" stroke-width="2"/><path d="M428 101 L434 106 L428 111" fill="none" stroke="${COLOR.mute}" stroke-width="2"/>`;
  b += rect(24, 162, 592, 46, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 180, '완화 ① 절전 시간 = 디스플레이 끄기 시간 → ②의 "화면만 사라진 구간"을 없앰', { size: 8.6, fill: COLOR.text });
  b += t(36, 198, '완화 ② "모니터 연결 기준 창 위치 기억" 켜기 → ③에서 B를 원래 화면으로 되돌림(버전에 따라 있음)', { size: 8.6, fill: COLOR.text });
  return figure(
    '절전 복귀 후 창 몰림의 구조',
    W, 220, b,
    '모니터가 꺼질 때 연결이 끊긴 것처럼 알리면, 윈도우는 그 화면이 사라졌다고 보고 창을 남은 화면으로 옮깁니다. 모니터가 돌아와도 창은 이미 옮겨진 뒤라 한쪽에 몰려 보입니다. 절전 시간과 디스플레이 끄기 시간을 같게 하거나 창 위치 기억 옵션을 켜면 완화됩니다.'
  );
}

function gameLoadTimeline() {
  const W = 640;
  let b = '';
  b += t(24, 24, '게임을 SSD에 깔면 — 줄어드는 건 기다림, 프레임은 그대로', { weight: 600, size: 12.5 });
  const x0 = 96;
  const row = (y, label, l1, l2, c) => {
    let o = t(x0 - 10, y + 15, label, { size: 9, weight: 700, fill: COLOR.text, anchor: 'end' });
    let x = x0;
    o += rect(x, y + 2, l1, 20, c, { r: 3 }); o += t(x + l1 / 2, y + 16, '로딩', { size: 8, weight: 700, fill: '#fff', anchor: 'middle' }); x += l1 + 4;
    o += rect(x, y + 2, 240, 20, COLOR.soft, { r: 3, stroke: COLOR.line }); o += t(x + 120, y + 16, '플레이 — 프레임은 GPU·CPU 몫', { size: 8, fill: COLOR.text, anchor: 'middle' }); x += 244;
    o += rect(x, y + 2, l2, 20, c, { r: 3 }); o += t(x + l2 / 2, y + 16, '맵 로딩', { size: 7.6, weight: 700, fill: '#fff', anchor: 'middle' }); x += l2 + 4;
    o += rect(x, y + 2, 616 - x, 20, COLOR.soft, { r: 3, stroke: COLOR.line });
    return o;
  };
  b += row(44, 'SSD', 40, 46, COLOR.fit);
  b += row(76, 'HDD', 120, 120, COLOR.mute);
  b += t(x0, 118, '같은 장면의 플레이 구간은 길이도 속도도 같고, 달라지는 건 로딩 칸의 길이뿐', { size: 8, fill: COLOR.mute });
  // 예외
  b += rect(24, 132, 592, 56, COLOR.soft, { r: 6, stroke: COLOR.over });
  b += t(36, 150, '예외 — 플레이 중에도 계속 읽는 오픈월드 일부', { size: 9, weight: 700, fill: COLOR.over });
  for (let i = 0; i < 14; i++) { b += rect(40 + i * 40, 160, 6, 14, COLOR.over, { r: 1 }); }
  b += t(36, 200, '작은 읽기가 플레이 내내 끼어들어 HDD에서는 끊김·늦게 뜨는 풍경(팝인)이 생길 수 있음 → 이런 게임만 SSD로', { size: 7.8, fill: COLOR.text });
  return figure(
    '게임 설치 위치와 로딩',
    W, 212, b,
    '게임을 SSD에 설치하면 실행과 맵 로딩처럼 기다리는 구간이 짧아지지만, 플레이 중의 프레임은 그래픽카드와 CPU가 정하므로 HDD와 같습니다. 다만 플레이 중에도 계속 데이터를 읽는 일부 오픈월드 게임은 HDD에서 끊김이나 늦게 뜨는 풍경이 생길 수 있어, 이런 게임은 SSD에 두는 편이 낫습니다.'
  );
}

/**
 * DNS 를 바꿔도 달라지는 건 주소 찾기 칸뿐 — 내려받기 칸은 회선·서버 몫.
 * dns-change-speed 고정. 칸 길이는 개념(수치 아님).
 */
function dnsLookupVsTransfer() {
  const W = 640;
  let b = '';
  b += t(24, 24, '접속 한 번의 시간 — DNS가 쥔 건 맨 앞의 짧은 칸뿐입니다', { weight: 600, size: 12.5 });
  const x0 = 110;
  const row = (y, label, look) => {
    let o = t(x0 - 10, y + 15, label, { size: 9, weight: 700, fill: COLOR.text, anchor: 'end' });
    o += rect(x0, y + 2, look, 20, COLOR.accent, { r: 3 });
    o += t(x0 + look + 6, y - 4, '주소 찾기', { size: 7.6, fill: COLOR.accent });
    const x = x0 + look + 4;
    o += rect(x, y + 2, 616 - x, 20, COLOR.soft, { r: 3, stroke: COLOR.line });
    o += t(x + (616 - x) / 2, y + 16, '내려받기 — 회선 · 공유기 · 상대 서버가 정하는 칸', { size: 8.4, fill: COLOR.text, anchor: 'middle' });
    return o;
  };
  b += row(52, '통신사 DNS', 26);
  b += row(96, '공개 DNS', 18);
  b += t(x0, 138, '바꿔서 달라지는 건 앞 칸의 길이뿐 — 뒤 칸은 그대로입니다', { size: 8.4, fill: COLOR.mute });
  b += rect(24, 152, 592, 52, COLOR.soft, { r: 6, stroke: COLOR.line });
  b += t(36, 170, '자주 가는 사이트는 앞 칸조차 없음 — 한 번 찾은 주소를 컴퓨터·브라우저가 기억(캐시)', { size: 8.4, weight: 700, fill: COLOR.fit });
  b += t(36, 190, '반대로 큰 서비스가 더 먼 서버로 안내하면 뒤 칸이 길어질 수도 있음(경우가 있다는 보고)', { size: 8.4, fill: COLOR.over });
  return figure(
    'DNS 변경과 접속 시간',
    W, 218, b,
    '사이트에 접속할 때 DNS는 맨 앞에서 이름을 주소로 바꿔 주는 짧은 구간만 맡고, 실제 데이터를 내려받는 긴 구간은 회선과 공유기, 상대 서버가 정합니다. DNS를 바꾸면 앞 구간의 길이만 달라지고, 자주 가는 사이트는 주소를 기억해 두므로 앞 구간 자체가 없는 경우가 많습니다. 칸 길이는 개념을 보여 주기 위한 것이며 측정값이 아닙니다.'
  );
}
