"use client";

import { Card, CardHeader, CardTitle, CardContent } from "./ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

export function ComparisonChart({ data }) {
  return (
    <Card className="bg-white col-span-1 md:col-span-2">
      <CardHeader className="pb-2">
        <CardTitle>Cohort Average Comparison</CardTitle>
        <p className="text-sm text-neutral-500 mt-1">Comparing Engagement and Boredom across all users</p>
      </CardHeader>
      <CardContent className="h-[350px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 20, right: 30, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
            <XAxis dataKey="person" tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: '#4B5563', fontWeight: 500 }} />
            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#9CA3AF' }} />
            <Tooltip 
              cursor={{ fill: '#F3F4F6', radius: 4 }}
              contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}
            />
            <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
            <Bar dataKey="avgEngagement" name="Avg Engagement" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} maxBarSize={50} />
            <Bar dataKey="avgBoredom" name="Avg Boredom" fill="var(--color-chart-2)" radius={[4, 4, 0, 0]} maxBarSize={50} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
