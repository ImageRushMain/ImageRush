
import { useLazyLoad } from '../hooks/useLazyLoad';
import { Skeleton } from './Skeleton';

export function LazyImageCard({ src, alt }: { src: string; alt: string }) {
  const { ref, isVisible } = useLazyLoad({ rootMargin: '200px' });

  return (
    <div ref={ref} className="h-48 w-full bg-zinc-100 dark:bg-zinc-800 rounded-lg overflow-hidden relative">
      {isVisible ? (
        <img 
          src={src} 
          alt={alt} 
          className="object-cover w-full h-full transition-opacity duration-500 opacity-100" 
          loading="lazy" 
          decoding="async"
          onError={(e) => {
            e.currentTarget.src = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500";
            e.currentTarget.style.opacity = "0.5";
          }}
        />
      ) : (
        <Skeleton className="w-full h-full absolute inset-0" />
      )}
    </div>
  );
}

// Render list of mock assets
export function AssetGallery() {
  const mockAssets = [
    { id: "1", src: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=500", alt: "Artistic Flower" },
    { id: "2", src: "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=500", alt: "Retro Technology" },
    { id: "3", src: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500", alt: "Abstract 3D Waves" },
    { id: "4", src: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=500", alt: "Landscape Valley" },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 p-4">
      {mockAssets.map((asset) => (
        <LazyImageCard key={asset.id} src={asset.src} alt={asset.alt} />
      ))}
    </div>
  );
}
