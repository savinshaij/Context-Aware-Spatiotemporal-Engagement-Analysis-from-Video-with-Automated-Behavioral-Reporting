"use client";

import { Card, CardHeader, CardTitle, CardContent } from "./ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export function DistributionChart({ data }) {
  // Process data to count occurrences of High (3), Medium (2), Low (1), None (0) for Engagement
  // We'll keep it simple: Count of each state
  
  const distribution = [
    { name: "Engagement", High: 0, Med: 0, Low: 0, None: 0 },
    { name: "Boredom", High: 0, Med: 0, Low: 0, None: 0 },
    { name: "Confusion", High: 0, Med: 0, Low: 0, None: 0 },
    { name: "Frustration", High: 0, Med: 0, Low: 0, None: 0 },
  ];

  data.forEach((d) => {
    ['engagement', 'boredom', 'confusion', 'frustration'].forEach((metric, idx) => {
      const val = d[metric];
      if (val === 3) distribution[idx].High += 1;
      else if (val === 2) distribution[idx].Med += 1;
      else if (val === 1) distribution[idx].Low += 1;
      else if (val === 0) distribution[idx].None += 1;
    });
  });

  return (
    <Card className="flex flex-col h-full bg-white">
      <CardHeader className="pb-2">
        <CardTitle>State Distribution</CardTitle>
        <p className="text-sm text-neutral-500 mt-1">Count of emotion intensity levels</p>
      </CardHeader>
      <CardContent className="h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={distribution} layout="vertical" margin={{ top: 0, right: 10, left: 20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
            <XAxis type="number" hide />
            <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#4B5563', fontWeight: 500 }} />
            <Tooltip 
              cursor={{ fill: '#F3F4F6' }}
              contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}
            />
            <Bar dataKey="High" stackId="a" fill="var(--color-chart-1)" radius={[0, 0, 0, 0]} />
            <Bar dataKey="Med" stackId="a" fill="var(--color-chart-3)" radius={[0, 0, 0, 0]} />
            <Bar dataKey="Low" stackId="a" fill="var(--color-chart-2)" radius={[0, 0, 0, 0]} />
            <Bar dataKey="None" stackId="a" fill="#E5E7EB" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="flex justify-center gap-4 mt-2 mb-2">
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-[var(--color-chart-1)]"></div><span className="text-xs text-neutral-500">High (3)</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-[var(--color-chart-3)]"></div><span className="text-xs text-neutral-500">Med (2)</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-[var(--color-chart-2)]"></div><span className="text-xs text-neutral-500">Low (1)</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-neutral-200"></div><span className="text-xs text-neutral-500">None (0)</span></div>
        </div>
      </CardContent>
    </Card>
  );
}
