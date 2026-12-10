export function exportSvgContainerToPng(container: HTMLElement | null, filename: string): boolean {
    if (!container) {
        return false;
    }

    const svg = container.querySelector<SVGSVGElement>('svg.recharts-surface') ?? container.querySelector('svg');
    if (!svg) {
        return false;
    }

    const rect = svg.getBoundingClientRect();
    const width = Math.max(Math.round(rect.width), 600);
    const height = Math.max(Math.round(rect.height), 320);

    const cloned = svg.cloneNode(true) as SVGSVGElement;
    cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    cloned.setAttribute('width', String(width));
    cloned.setAttribute('height', String(height));

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(cloned);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
        const scale = 2;
        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;

        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--card').trim() || '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.scale(scale, scale);
            ctx.drawImage(img, 0, 0, width, height);

            canvas.toBlob((pngBlob) => {
                if (pngBlob) {
                    const pngUrl = URL.createObjectURL(pngBlob);
                    const link = document.createElement('a');
                    link.href = pngUrl;
                    link.setAttribute('download', filename.endsWith('.png') ? filename : `${filename}.png`);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(pngUrl);
                }
            }, 'image/png');
        }
        URL.revokeObjectURL(url);
    };
    img.onerror = () => {
        URL.revokeObjectURL(url);
    };
    img.src = url;

    return true;
}

