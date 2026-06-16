"use client";

import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "./ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

export function TimelineChart({ data }) {
  const [activeMetrics, setActiveMetrics] = useState({
    engagement: true,
    boredom: true,
    confusion: true,
    frustration: true,
  });

  const toggleMetric = (metric) => {
    setActiveMetrics(prev => ({ ...prev, [metric]: !prev[metric] }));
  };

  const colors = {
    engagement: "var(--color-chart-1)",
    boredom: "var(--color-chart-2)",
    confusion: "var(--color-chart-3)",
    frustration: "var(--color-chart-4)",
  };

  return (
    <Card className="flex flex-col h-full bg-white">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <div>
          <CardTitle>Timeline Progression</CardTitle>
          <p className="text-sm text-neutral-500 mt-1">Scores (0-3) over time in seconds</p>
        </div>
        <div className="flex gap-2">
          {Object.keys(activeMetrics).map(metric => (
            <button
              key={metric}
              onClick={() => toggleMetric(metric)}
              className={`text-xs px-3 py-1 rounded-full capitalize font-medium transition-colors ${
                activeMetrics[metric] 
                  ? "text-neutral-800 shadow-sm" 
                  : "bg-neutral-100 text-neutral-400"
              }`}
              style={activeMetrics[metric] ? { backgroundColor: colors[metric] + '33', border: `1px solid ${colors[metric]}` } : {}}
            >
              {metric}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
            <XAxis dataKey="second" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#9CA3AF' }} />
            <YAxis domain={[0, 3]} ticks={[0, 1, 2, 3]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#9CA3AF' }} />
            <Tooltip 
              contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}
              cursor={{ stroke: '#E5E7EB', strokeWidth: 2 }}
            />
            {activeMetrics.engagement && (
              <Line type="monotone" dataKey="engagement" stroke={colors.engagement} strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
            )}
            {activeMetrics.boredom && (
              <Line type="monotone" dataKey="boredom" stroke={colors.boredom} strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
            )}
            {activeMetrics.confusion && (
              <Line type="monotone" dataKey="confusion" stroke={colors.confusion} strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
            )}
            {activeMetrics.frustration && (
              <Line type="monotone" dataKey="frustration" stroke={colors.frustration} strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
            )}
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
