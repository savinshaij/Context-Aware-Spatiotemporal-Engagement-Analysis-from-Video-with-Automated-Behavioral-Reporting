"use client";

import { Users } from "lucide-react";

export function Header({ selectedPerson, onPersonChange, persons }) {
  return (
    <header className="flex flex-col md:flex-row items-start md:items-center justify-between pb-8">
      <div>
        <h1 className="text-4xl font-bold tracking-tight text-neutral-900 mb-2">
          Engagement Analysis
        </h1>
        <p className="text-lg text-neutral-500 max-w-2xl">
          Observe and measure engagement traces over time and track performance metrics across multiple users.
        </p>
      </div>

      <div className="mt-4 md:mt-0 flex items-center bg-white border border-neutral-200 rounded-full py-2 px-4 shadow-[0_2px_10px_rgb(0,0,0,0.03)] hover:shadow-[0_4px_15px_rgb(0,0,0,0.05)] transition-shadow">
        <Users className="w-5 h-5 text-neo-mint mr-3 bg-neutral-100 rounded-full p-0.5" />
        <select
          value={selectedPerson}
          onChange={(e) => onPersonChange(e.target.value)}
          className="bg-transparent border-none outline-none text-neutral-800 font-medium cursor-pointer"
        >
          {persons.map((p, idx) => (
            <option key={p || `p-${idx}`} value={p || "Unknown"}>{p || "Unknown Person"}</option>
          ))}
        </select>
      </div>
    </header>
  );
}
