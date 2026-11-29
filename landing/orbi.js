/**
 * Widget faces taken from the prototype (focus, break, paused, done, idle).
 * DOM copies use CSS variables so light and dark ink switch with the theme.
 * Pass a baked palette when the SVG will be drawn to a canvas.
 */

const FACES = {
  focus: {
    visor: "M142 238 C142 214 193 196 256 196 C319 196 370 214 370 238 C370 262 319 280 256 280 C193 280 142 262 142 238Z",
    eyes: "circles",
    pupils: [[222, 252, 23], [290, 252, 23]],
  },
  break: {
    visor: "M144 234 C144 213 194.1 196 256 196 C317.9 196 368 213 368 234 C368 249.5 317.9 262 256 262 C194.1 262 144 249.5 144 234Z",
    eyes: "arcs",
    arcs: ["M192 240 Q216 210 240 240", "M272 240 Q296 210 320 240"],
  },
  paused: {
    visor: "M148 222 C148 228.6 201 234 256 234 C311 234 364 228.6 364 222 C364 238.6 316 252 256 252 C196 252 148 238.6 148 222Z",
    eyes: "none",
  },
  done: {
    visor: "M150 236 C150 185 197 150 256 150 C315 150 362 185 362 236 C362 287 315 318 256 318 C197 318 150 287 150 236Z",
    eyes: "circles",
    pupils: [[218, 232, 16], [294, 232, 16]],
  },
  idle: {
    visor: "M138 232 C138 197.8 190.8 170 256 170 C321.2 170 374 197.8 374 232 C374 266.2 321.2 294 256 294 C190.8 294 138 266.2 138 232Z",
    eyes: "circles",
    pupils: [[218, 236, 25], [294, 236, 25]],
  },
};

const CSS_INK = {
  body: "var(--orbi-body)",
  visor: "var(--orbi-visor)",
  eye: "var(--orbi-eye)",
  rim: "var(--orbi-rim)",
};

export function orbiSvg(state, uid, ink = CSS_INK) {
  const face = FACES[state] || FACES.idle;
  const clip = `clip-${uid}`;
  const eyes = face.eyes === "circles"
    ? face.pupils.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink.eye}"/>`).join("")
    : face.eyes === "arcs"
      ? face.arcs.map((d) => `<path d="${d}" fill="none" stroke="${ink.eye}" stroke-width="12" stroke-linecap="round"/>`).join("")
      : "";
  const rim = ink.rim && ink.rim !== "none"
    ? `<circle cx="256" cy="250" r="166" fill="none" stroke="${ink.rim}" stroke-width="8"/>`
    : "";
  return `<svg class="orbi" xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="82 76 348 348" aria-hidden="true">
    <defs><clipPath id="${clip}"><path d="${face.visor}"/></clipPath></defs>
    <circle cx="256" cy="250" r="170" fill="${ink.body}"/>
    ${rim}
    <path d="${face.visor}" fill="${ink.visor}"/>
    <g clip-path="url(#${clip})">${eyes}</g>
  </svg>`;
}

export function mountFaces(root, state) {
  let n = 0;
  root.querySelectorAll("[data-orbi]").forEach((el) => {
    const name = el.getAttribute("data-orbi") === "live" ? state : el.getAttribute("data-orbi");
    el.innerHTML = orbiSvg(name, `f${n++}`);
  });
}

export function setLiveFace(root, state) {
  let n = 0;
  root.querySelectorAll('[data-orbi="live"]').forEach((el) => {
    el.innerHTML = orbiSvg(state, `live${n++}`);
  });
}

export const BAKED = {
  dark: { body: "#FFFFFF", visor: "#1B1220", eye: "#FFFFFF", rim: "#CFCBD6" },
  light: { body: "#1B1220", visor: "#FFFFFF", eye: "#1B1220", rim: "none" },
};
