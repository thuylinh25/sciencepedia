"use client";

import { useEffect, useRef } from "react";

import { PANORAMA_U_SIGN } from "@/lib/night-sky/photo-projection";

/**
 * Lớp ẢNH THẬT của chế độ "Thực tế": một canvas WebGL nằm DƯỚI canvas
 * của VirtualSky, vẽ ảnh toàn cảnh Ngân Hà của ESO (eso0932a,
 * ESO/S. Brunier, CC BY 4.0 — xem NOTICE.md trong public/night-sky/)
 * chiếu lại theo đúng nơi, giờ và hướng nhìn hiện tại.
 *
 * Mỗi điểm ảnh chạy ngược chuỗi biến đổi của
 * `src/lib/night-sky/photo-projection.ts` (bản TS của cùng công thức
 * được kiểm thử ở đó): điểm ảnh → phương vị/độ cao bằng hàm ngược
 * phép chiếu lập thể của engine → xích kinh/xích vĩ → kinh/vĩ độ
 * thiên hà → toạ độ mẫu trong ảnh equirectangular. Vì dùng đúng
 * phép chiếu của engine (gồm PATCH-2/7) nên dải Ngân Hà trong ảnh
 * nằm khớp với chấm sao, đường nối và nhãn engine vẽ đè lên trên.
 *
 * Ảnh chỉ tải khi component được gắn (SkyCanvas chỉ gắn lúc người
 * đọc bật chế độ Thực tế lần đầu) — chế độ Sơ đồ mặc định không tốn
 * một byte nào cho ảnh này. Từ Major #5 (2026-12-09) ảnh về hai đợt:
 * bản nhẹ ~0,47 MB cho khung đầu tiên, bản đầy đủ 2,37 MB tráo vào
 * cùng texture sau lúc rảnh (xem `PANORAMA_SRC_SM`).
 */

/** Trạng thái khung nhìn lớp ảnh cần mỗi khung hình — SkyCanvas đọc
    sống từ engine (kéo khung không qua React) và từ trang (giờ sao
    đổi theo đồng hồ đang xem). */
export type PhotoViewState = {
  /** Lệch phương vị nội bộ của engine (độ, az_off thô — KHÔNG phải
      phương vị tâm khung). */
  azOffDeg: number;
  /** Lệch độ cao nội bộ của engine (độ, el_off). */
  elOffDeg: number;
  /** Góc nhìn hiện tại (độ). */
  fovDeg: number;
  /** Giờ sao địa phương (giờ thập phân 0–24). */
  lstHours: number;
  /** Vĩ độ người xem (độ). */
  latDeg: number;
};

const PANORAMA_SRC = "/night-sky/milkyway-eso.jpg";

/**
 * Bản NHẸ của cùng ảnh toàn cảnh (2048×1024, ~0,47 MB so với 2,37 MB —
 * xem NOTICE.md): khung đầu tiên của chế độ Thực tế vẽ bằng bản này,
 * bản đầy đủ 3840×1920 được tải sau lúc rảnh (requestIdleCallback) và
 * tráo vào ĐÚNG texture đang dùng, nên hình không nhảy, không đổi
 * phép chiếu — chỉ tăng độ nét. Bản nhẹ hỏng thì tải thẳng bản đầy đủ;
 * bản đầy đủ hỏng sau khi bản nhẹ đã lên thì giữ nguyên bản nhẹ.
 */
const PANORAMA_SRC_SM = "/night-sky/milkyway-eso-sm.jpg";

const VERT_SRC = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/* Mã GLSL nội suy PANORAMA_U_SIGN thẳng từ photo-projection.ts —
   hằng số chiều u của ảnh chỉ sống ở một nơi (xem giải thích ở đó). */
const FRAG_SRC = `
precision highp float;

uniform vec2 uSize;
uniform float uF;
uniform float uAzOff;
uniform float uElOff;
uniform float uLst;
uniform float uLat;
uniform sampler2D uPhoto;

const float PI = 3.141592653589793;
const float TWO_PI = 6.283185307179586;

void main() {
  float w = uSize.x;
  float h = uSize.y;
  // Hệ trung gian của engine đo từ tâm–đáy canvas theo đơn vị chiều
  // cao; gl_FragCoord gốc ở đáy–trái nên Y = fragCoord.y / h.
  float X = (gl_FragCoord.x - w * 0.5) / h;
  float Y = gl_FragCoord.y / h;
  float P = sqrt(X * X + Y * Y);
  float sinEl1 = sin(uElOff);
  float cosEl1 = cos(uElOff);
  float el;
  float azRel;
  if (P < 1e-6) {
    // Điểm neo của phép chiếu (điểm tiếp xúc): giới hạn khi P → 0.
    el = uElOff;
    azRel = PI;
  } else {
    float c = 2.0 * atan(P, 2.0 * uF);
    float sinC = sin(c);
    float cosC = cos(c);
    el = asin(clamp(cosC * sinEl1 + Y * sinC * cosEl1 / P, -1.0, 1.0));
    azRel = PI + atan(X * sinC, P * cosEl1 * cosC - Y * sinEl1 * sinC);
  }
  float az = azRel + uAzOff;

  // Phương vị/độ cao → xích kinh/xích vĩ (cùng công thức bản TS).
  float sinAlt = sin(el);
  float cosAlt = cos(el);
  float sinLat = sin(uLat);
  float cosLat = cos(uLat);
  float sinDec = sinAlt * sinLat + cosAlt * cosLat * cos(az);
  float dec = asin(clamp(sinDec, -1.0, 1.0));
  float cosDec = cos(dec);
  float hourAngle = atan(
    -cosAlt * sin(az),
    sinAlt * cosLat - cosAlt * cos(az) * sinLat
  );
  float ra = uLst - hourAngle;

  // Xích đạo J2000 → thiên hà: ba hàng của ma trận quay chuẩn,
  // nhân tường minh từng hàng để khỏi lệch quy ước cột/hàng của GLSL.
  vec3 eq = vec3(cosDec * cos(ra), cosDec * sin(ra), sinDec);
  vec3 gal = vec3(
    dot(eq, vec3(-0.0548755604162154, -0.8734370902348850, -0.4838350155487132)),
    dot(eq, vec3( 0.4941094278755837, -0.4448296299600112,  0.7469822444972189)),
    dot(eq, vec3(-0.8676661490190047, -0.1980763734312015,  0.4559837761750669))
  );
  float l = atan(gal.y, gal.x);
  float b = asin(clamp(gal.z, -1.0, 1.0));

  float u = fract(0.5 + (${PANORAMA_U_SIGN.toFixed(1)}) * l / TWO_PI);
  float v = 0.5 + b / PI;
  vec3 photo = texture2D(uPhoto, vec2(u, v)).rgb;

  // Dưới chân trời: ảnh toàn cảnh chứa cả nửa thiên cầu đang ở dưới
  // mặt đất — che bằng nền gần đen (màu bóng chân trời của bản đồ
  // trong mockup), mép mềm ~2° để đường chân trời không răng cưa.
  float horizon = smoothstep(-0.02, 0.015, el);
  vec3 col = mix(vec3(0.004, 0.006, 0.014), photo, horizon);
  gl_FragColor = vec4(col, 1.0);
}
`;

type GlState = {
  gl: WebGLRenderingContext;
  texture: WebGLTexture;
  uniforms: {
    size: WebGLUniformLocation | null;
    f: WebGLUniformLocation | null;
    azOff: WebGLUniformLocation | null;
    elOff: WebGLUniformLocation | null;
    lst: WebGLUniformLocation | null;
    lat: WebGLUniformLocation | null;
  };
  ready: boolean;
  failed: boolean;
  /** Nạp (lại) ảnh toàn cảnh — giữ trong state để lần bật lại sau
      một lần tải hỏng thử lại được. */
  load?: () => void;
};

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  src: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function PhotoLayer({
  wanted,
  getViewState,
  onReady,
  onError,
}: {
  /** Người đọc đang chọn chế độ Thực tế. Vòng vẽ chỉ chạy khi
      `wanted` và ảnh đã tải xong; tắt chế độ là vòng vẽ dừng hẳn. */
  wanted: boolean;
  /** Đọc trạng thái khung nhìn mới nhất mỗi khung hình (qua ref ở
      SkyCanvas — kéo khung không dựng lại React). */
  getViewState: () => PhotoViewState | null;
  /** Gọi một lần khi ảnh tải xong và sẵn sàng vẽ. */
  onReady?: () => void;
  /** Gọi khi WebGL không dùng được hoặc ảnh tải hỏng. */
  onError?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GlState | null>(null);
  const wantedRef = useRef(wanted);
  wantedRef.current = wanted;
  const getViewRef = useRef(getViewState);
  getViewRef.current = getViewState;
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const errorRef = useRef(onError);
  errorRef.current = onError;

  /* Dựng ngữ cảnh + tải ảnh: chạy một lần khi component được gắn.
     Tải hỏng thì ghi cờ `failed`; lần bật chế độ kế tiếp thử lại
     (effect theo `wanted` ở dưới) thay vì hỏng vĩnh viễn tới khi
     tải lại trang. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
    });
    const vert = gl ? compileShader(gl, gl.VERTEX_SHADER, VERT_SRC) : null;
    const frag = gl ? compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC) : null;
    const program = gl ? gl.createProgram() : null;
    const texture = gl ? gl.createTexture() : null;
    if (!gl || !vert || !frag || !program || !texture) {
      errorRef.current?.();
      return;
    }
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      errorRef.current?.();
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    // Một tam giác phủ kín khung (rẻ hơn hai tam giác của quad).
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(gl.getUniformLocation(program, "uPhoto"), 0);

    const state: GlState = {
      gl,
      texture,
      uniforms: {
        size: gl.getUniformLocation(program, "uSize"),
        f: gl.getUniformLocation(program, "uF"),
        azOff: gl.getUniformLocation(program, "uAzOff"),
        elOff: gl.getUniformLocation(program, "uElOff"),
        lst: gl.getUniformLocation(program, "uLst"),
        lat: gl.getUniformLocation(program, "uLat"),
      },
      ready: false,
      failed: false,
    };
    stateRef.current = state;

    /** Nạp một ảnh vào ĐÚNG texture đang dùng (dùng chung cho bản nhẹ
        lẫn bản đầy đủ — tráo bản đầy đủ không tạo texture mới). */
    const upload = (img: HTMLImageElement) => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      // v = 1 phải là hàng TRÊN của ảnh (b = +90°) — lật trục y
      // lúc nạp để công thức v trong shader/photo-projection khớp.
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      // Ảnh 3840×1920 (và bản nhẹ 2048×1024) không phải luỹ thừa hai:
      // WebGL1 chỉ cho CLAMP_TO_EDGE + không mipmap với ảnh NPOT. Mép
      // nối ở l = 180° (đối tâm thiên hà, vùng mờ) nên vệt lọc ở mép
      // gần như không thấy.
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    };

    let idleHandle: number | null = null;
    let idleIsTimeout = false;
    const cancelIdle = () => {
      if (idleHandle === null) return;
      if (idleIsTimeout) window.clearTimeout(idleHandle);
      else window.cancelIdleCallback?.(idleHandle);
      idleHandle = null;
    };

    const load = () => {
      let fullStarted = false;
      const loadFull = () => {
        if (disposed || fullStarted) return;
        fullStarted = true;
        const img = new Image();
        img.onload = () => {
          if (disposed) return;
          upload(img);
          if (!state.ready) {
            // Đường dự phòng: bản nhẹ hỏng, bản đầy đủ là ảnh đầu tiên lên được.
            state.ready = true;
            state.failed = false;
            readyRef.current?.();
          }
        };
        img.onerror = () => {
          if (disposed) return;
          // Bản nhẹ đã lên thì lỗi này vô hình với người đọc: giữ bản nhẹ.
          if (state.ready) return;
          state.failed = true;
          errorRef.current?.();
        };
        img.src = PANORAMA_SRC;
      };

      const img = new Image();
      img.onload = () => {
        if (disposed) return;
        upload(img);
        state.ready = true;
        state.failed = false;
        readyRef.current?.();
        // Bản đầy đủ về sau lúc rảnh — không tranh băng thông với
        // khung hình đầu tiên người đọc đang chờ.
        if (typeof window.requestIdleCallback === "function") {
          idleIsTimeout = false;
          idleHandle = window.requestIdleCallback(loadFull, { timeout: 4000 });
        } else {
          idleIsTimeout = true;
          idleHandle = window.setTimeout(loadFull, 1500);
        }
      };
      img.onerror = () => {
        if (disposed) return;
        loadFull();
      };
      img.src = PANORAMA_SRC_SM;
    };
    state.load = load;
    load();

    return () => {
      disposed = true;
      cancelIdle();
      stateRef.current = null;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  /* Thử tải lại khi người đọc bật lại chế độ sau một lần tải hỏng. */
  useEffect(() => {
    const state = stateRef.current;
    if (wanted && state?.failed) {
      state.failed = false;
      state.load?.();
    }
  }, [wanted]);

  /* Vòng vẽ: chỉ chạy khi chế độ Thực tế đang bật; mỗi khung hình
     đọc trạng thái mới nhất từ engine nên kéo/zoom/phát thời gian
     đều mượt như canvas chính. Kích thước đệm bám DPR (tối đa 2
     như PATCH-SCIENCEPEDIA-3 của engine). */
  useEffect(() => {
    if (!wanted) return;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      const state = stateRef.current;
      if (!canvas || !state || !state.ready) return;
      const view = getViewRef.current();
      if (!view) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (w === 0 || h === 0) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const { gl } = state;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(state.uniforms.size, w, h);
      gl.uniform1f(
        state.uniforms.f,
        view.fovDeg > 0 ? (0.42 * 30) / view.fovDeg : 0.42,
      );
      gl.uniform1f(state.uniforms.azOff, (view.azOffDeg * Math.PI) / 180);
      gl.uniform1f(state.uniforms.elOff, (view.elOffDeg * Math.PI) / 180);
      gl.uniform1f(state.uniforms.lst, ((view.lstHours * 15) * Math.PI) / 180);
      gl.uniform1f(state.uniforms.lat, (view.latDeg * Math.PI) / 180);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, state.texture);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [wanted]);

  return <canvas ref={canvasRef} aria-hidden className="block h-full w-full" />;
}
