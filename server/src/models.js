// Background-removal models the server can run. All are commercially usable.
// Preprocessing matches the reference implementation in rembg.
export const MODELS = {
  // BiRefNet (MIT): state-of-the-art open model; best on hair, fur, fine detail and hard scenes.
  'birefnet-general': {
    label: 'BiRefNet general',
    file: 'BiRefNet-general-epoch_244.onnx',
    size: 1024,
    mean: [0.485, 0.456, 0.406],
    std: [0.229, 0.224, 0.225],
    sigmoid: true,
  },
  // ISNet (Apache-2.0): smaller and faster, lower quality. Used as a fallback.
  isnet: {
    label: 'ISNet general use',
    file: 'isnet-general-use.onnx',
    size: 1024,
    mean: [0.5, 0.5, 0.5],
    std: [1, 1, 1],
    sigmoid: false,
  },
  // U2-Net portable (Apache-2.0): tiny (~4.6 MB) and light on memory. Fits on 512 MB servers.
  u2netp: {
    label: 'U2-Net portable',
    file: 'u2netp.onnx',
    size: 320,
    mean: [0.485, 0.456, 0.406],
    std: [0.229, 0.224, 0.225],
    sigmoid: false,
  },
};

export const DEFAULT_MODEL = 'birefnet-general'; // "Best quality"
export const FAST_MODEL = 'isnet'; // "Fast"
