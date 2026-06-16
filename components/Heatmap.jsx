"use client";

import { Card, CardHeader, CardTitle, CardContent } from "./ui/card";

export function Heatmap({ data }) {
  const metrics = ['engagement', 'boredom', 'confusion', 'frustration'];
  
  // Create color ramp based on intensity
  const getColor = (metric, intensity) => {
    if (intensity === 0) return '#F3F4F6'; // neutral gray
    
    // Using standard tailwind hues
    const hues = {
      engagement: [110, 80, 50], // Emerald tones
      boredom: [90, 60, 45], // Amber tones
      confusion: [90, 70, 50], // Blue tones
      frustration: [90, 70, 50] // Red tones
    };
    
    const [l1, l2, l3] = hues[metric];
    const l = intensity === 1 ? l1 : intensity === 2 ? l2 : l3;
    
    if (metric === 'engagement') return `hsl(150, 80%, ${l}%)`;
    if (metric === 'boredom') return `hsl(40, 90%, ${l}%)`;
    if (metric === 'confusion') return `hsl(210, 90%, ${l}%)`;
    if (metric === 'frustration') return `hsl(0, 80%, ${l}%)`;
    
    return '#E5E7EB';
  };

  return (
    <Card className="bg-white">
      <CardHeader className="pb-4">
        <CardTitle>Intensity Heatmap</CardTitle>
        <p className="text-sm text-neutral-500 mt-1">Metric concentration over the session</p>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-3">
          {metrics.map(metric => (
            <div key={metric} className="flex items-center gap-3">
              <div className="w-24 text-sm font-medium text-neutral-600 capitalize">
                {metric}
              </div>
              <div className="flex-1 flex gap-1 h-8">
                {data.map(d => (
                  <div
                    key={`${d.second}-${metric}`}
                    className="flex-1 rounded-sm transition-colors hover:[filter:brightness(0.9)] cursor-crosshair"
                    style={{ backgroundColor: getColor(metric, d[metric]) }}
                    title={`Sec ${d.second}: ${d[metric]}`}
                  />
                ))}
              </div>
            </div>
          ))}
          
          {/* X axis labels */}
          <div className="flex items-center gap-3 mt-1">
            <div className="w-24"></div>
            <div className="flex-1 flex justify-between text-xs text-neutral-400">
              <span>0s</span>
              <span>{Math.floor(data.length / 2)}s</span>
              <span>{data.length}s</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
