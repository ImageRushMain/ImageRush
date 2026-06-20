import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { LazyImageCard } from './AssetGallery';

interface TemplateGridProps {
  templates: Array<{ id: string; url: string; title: string }>;
}

export function TemplateGrid({ templates }: TemplateGridProps) {
  const parentRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: Math.ceil(templates.length / 3), // 3 columns
    getScrollElement: () => parentRef.current,
    estimateSize: () => 200, // estimated row height
    overscan: 5,
  });

  return (
    <div
      ref={parentRef}
      className="w-full h-full overflow-auto"
      style={{
        height: '800px',
        width: '100%',
      }}
    >
      <div
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {rowVirtualizer.getVirtualItems().map((virtualRow) => (
          <div
            key={virtualRow.index}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: `${virtualRow.size}px`,
              transform: `translateY(${virtualRow.start}px)`,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '16px',
            }}
          >
            {/* Render 3 items per row */}
            {templates.slice(virtualRow.index * 3, virtualRow.index * 3 + 3).map((template) => (
              <LazyImageCard key={template.id} src={template.url} alt={template.title} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
