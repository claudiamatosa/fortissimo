/**
 * Whether a file input can open the camera. Only browsers on phones and tablets have `capture`:
 * elsewhere the same input would open the usual file window.
 */
export const opensCamera = () => 'capture' in HTMLInputElement.prototype;
