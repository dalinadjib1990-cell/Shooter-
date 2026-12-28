export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface FramePacer {
  schedule: (cb: () => void) => void;
  cancel: () => void;
}

export function createFramePacer(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  isSoftwareGl: boolean,
): FramePacer {
  let frameId = 0;
  let timerId = 0;
  let cancelled = false;

  const isWebGL2 =
    typeof WebGL2RenderingContext !== 'undefined' &&
    gl instanceof WebGL2RenderingContext;

  function afterDraw(cb: () => void) {
    if (cancelled) return;
    if (isWebGL2 && gl instanceof WebGL2RenderingContext) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (cancelled) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 80);
        }
      };
      timerId = window.setTimeout(poll, 6);
    } else {
      timerId = window.setTimeout(cb, 80);
    }
  }

  return {
    schedule(cb: () => void) {
      cancelled = false;
      if (isSoftwareGl) {
        afterDraw(cb);
      } else {
        frameId = requestAnimationFrame(cb);
      }
    },
    cancel() {
      cancelled = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(timerId);
    },
  };
}
