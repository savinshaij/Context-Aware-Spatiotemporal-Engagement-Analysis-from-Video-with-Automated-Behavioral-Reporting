"use client";

import { Card, CardHeader, CardTitle, CardContent } from "./ui/card";
import { Sparkles } from "lucide-react";

export function SummaryCard({ data }) {
  // auto-summarize insights based on data
  
  const generateInsights = () => {
    const insights = [];
    
    // Trend for engagement
    const firstHalfEng = data.slice(0, Math.max(1, Math.floor(data.length/2))).reduce((a, b) => a + b.engagement, 0) / Math.max(1, Math.floor(data.length/2));
    const secondHalfEng = data.slice(Math.floor(data.length/2)).reduce((a, b) => a + b.engagement, 0) / Math.max(1, Math.ceil(data.length/2));
    
    if (secondHalfEng > firstHalfEng + 0.2) {
      insights.push(`Engagement increased over time, averaging ${secondHalfEng.toFixed(1)}/3 towards the end.`);
    } else if (secondHalfEng < firstHalfEng - 0.2) {
      insights.push(`Engagement dropped slightly to ${secondHalfEng.toFixed(1)}/3 towards the end.`);
    } else {
      insights.push(`Engagement remained stable around ${secondHalfEng.toFixed(1)}/3 throughout.`);
    }

    // Checking confusion peaks
    const initialConfusion = data.filter(d => d.confusion > 1).length;
    if (initialConfusion > 0) {
      insights.push("Occasional confusion detected.");
    }

    // Checking overall frustration
    const totalFrustration = data.reduce((a, b) => a + b.frustration, 0);
    if (totalFrustration === 0) {
      insights.push("Zero frustration overall.");
    } else if (totalFrustration < 3) {
      insights.push("Low frustration overall.");
    } else {
      insights.push("High frustration detected in segments.");
    }

    return insights;
  };

  const insights = generateInsights();

  return (
    <Card className="bg-neo-peach/30 border-neo-peach h-full">
      <CardHeader className="pb-3 flex flex-row items-center justify-between">
        <CardTitle className="text-xl">Insights</CardTitle>
        <Sparkles className="w-5 h-5 text-amber-500" />
      </CardHeader>
      <CardContent>
        <ul className="space-y-4">
          {insights.map((insight, idx) => (
            <li key={idx} className="flex items-start gap-3 bg-white p-4 rounded-2xl shadow-sm border border-orange-50">
              <div className="w-6 h-6 rounded-full bg-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-xs font-bold text-amber-600">{idx + 1}</span>
              </div>
              <p className="text-neutral-700 font-medium leading-tight">{insight}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
