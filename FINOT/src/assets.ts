// Public files stay in /public for the Node/PDF server. Prefixing them with
// Vite's BASE_URL also makes the same build work from a GitHub Pages subpath.
export function assetUrl(file: string): string {
  return `${import.meta.env.BASE_URL}${file.replace(/^\//, "")}`;
}
