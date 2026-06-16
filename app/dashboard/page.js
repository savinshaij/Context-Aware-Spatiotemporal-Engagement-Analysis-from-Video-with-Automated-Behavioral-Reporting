"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";


import { Header } from "../../components/Header";
import { PersonCard } from "../../components/PersonCard";
import { TimelineChart } from "../../components/TimelineChart";
import { DistributionChart } from "../../components/DistributionChart";
import { Heatmap } from "../../components/Heatmap";
import { SummaryCard } from "../../components/SummaryCard";
import { ComparisonChart } from "../../components/ComparisonChart";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/card";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function Dashboard() {
  const [persons, setPersons] = useState([]);
  const [selectedPerson, setSelectedPerson] = useState("");
  const [allData, setAllData] = useState([]);
  const [personData, setPersonData] = useState([]);
  const [overallStats, setOverallStats] = useState([]);
  const [overallTimeline, setOverallTimeline] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [personImages, setPersonImages] = useState({});

  // Initial Load Simulation (API Fetch)
  useEffect(() => {
    const loadData = async () => {
      try {
        const isMockMode = localStorage.getItem("mock_mode") === "true";
        if (isMockMode) {
          const res = await fetch("/api/mock-result");
          const data = await res.json();
          if (data.ready) {
            localStorage.setItem("analysis_result", JSON.stringify(data.result));
          }
        }
      } catch (err) {
        console.error("Failed to fetch mock data:", err);
      }

      setTimeout(() => {
        try {
          const savedStr = localStorage.getItem("analysis_result");
          if (savedStr) {
            const parsed = JSON.parse(savedStr);
            const flatData = [];
            const pImages = {};
            parsed.forEach((p, index) => {
              const personName = p.name || `Person ${index + 1}`;
              if (p.image) pImages[personName] = p.image;
              if (p.timeline) {
                p.timeline.forEach(t => {
                  flatData.push({
                     person: personName,
                     second: t.time,
                     engagement: t.predictions?.engagement || 0,
                     boredom: t.predictions?.boredom || 0,
                     confusion: t.predictions?.confusion || 0,
                     frustration: t.predictions?.frustration || 0
                  });
                });
              }
            });

            const pList = [...new Set(flatData.map(d => d.person))];
            
            const oStats = pList.map(p => {
              const pD = flatData.filter(d => d.person === p);
              const avgEng = pD.reduce((acc, d) => acc + d.engagement, 0) / Math.max(1, pD.length);
              const avgBor = pD.reduce((acc, d) => acc + d.boredom, 0) / Math.max(1, pD.length);
              return { person: p, avgEngagement: parseFloat(avgEng.toFixed(2)), avgBoredom: parseFloat(avgBor.toFixed(2)) };
            });
            
            const maxSeconds = flatData.length > 0 ? Math.max(...flatData.map(d => d.second)) : 0;
            const oTimeline = [];
            for (let sec = 0; sec <= maxSeconds; sec++) {
              const secData = flatData.filter(d => d.second === sec);
              if (secData.length > 0) {
                 const avgEng = secData.reduce((sum, d) => sum + d.engagement, 0) / Math.max(1, secData.length);
                 oTimeline.push({ second: sec, engagement: parseFloat(avgEng.toFixed(2)) });
              }
            }

            setPersons(pList);
            setSelectedPerson(pList[0]);
            setAllData(flatData);
            setOverallStats(oStats);
            setOverallTimeline(oTimeline);
            setPersonImages(pImages);
            setIsLoading(false);
            return;
          }
        } catch (e) {
          console.error("Failed to parse analysis result", e);
        }

        // No data available
        setIsLoading(false);
      }, 800);
    };
    loadData();
  }, []);

  // Set person data when selection changes
  useEffect(() => {
    if (selectedPerson && allData.length > 0) {
      setPersonData(allData.filter(d => d.person === selectedPerson));
    }
  }, [selectedPerson, allData]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-neo-bg flex items-center justify-center p-8">
        <div className="animate-pulse flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-neo-mint border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-4 text-neutral-500 font-medium">Loading Dashboard Data...</p>
        </div>
      </div>
    );
  }

  if (persons.length === 0) {
    return (
      <div className="min-h-screen bg-neo-bg flex items-center justify-center p-8">
        <div className="flex flex-col items-center text-center max-w-md">
          <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
          </div>
          <h2 className="text-xl font-bold text-neutral-800 mb-2">No Analysis Data</h2>
          <p className="text-neutral-500 mb-6">Record and analyse a video first to see engagement metrics here.</p>
          <a href="/" className="px-6 py-3 rounded-full font-bold bg-neo-mint hover:bg-[#bbf7d0] text-emerald-900 border border-emerald-300 transition-colors">
            Go to Recorder
          </a>
        </div>
      </div>
    );
  }
  const avgEng = personData.length > 0 ? (personData.reduce((acc, d) => acc + d.engagement, 0) / personData.length).toFixed(1) : 0;
  const totalSecs = personData.length > 0 ? Math.max(...personData.map(d => d.second)) : 0;

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } }
  };

  return (
    <div className="min-h-screen bg-neo-bg p-4 md:p-8 lg:p-10 font-sans pb-24">
      <div className="max-w-7xl mx-auto space-y-8">

        <Header
          selectedPerson={selectedPerson}
          onPersonChange={setSelectedPerson}
          persons={persons}
        />

        <AnimatePresence mode="wait">
          <motion.div
            key={selectedPerson} // re-animate on person change
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
            className="space-y-8"
          >
            {/* Person Section */}
            <motion.div variants={itemVariants}>
              <PersonCard
                person={selectedPerson}
                totalSeconds={totalSecs}
                avgEngagement={avgEng}
                hexImage={personImages[selectedPerson]}
              />
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <motion.div variants={itemVariants} className="lg:col-span-2 relative z-10">
                <TimelineChart data={personData} />
              </motion.div>
              <motion.div variants={itemVariants} className="relative z-10">
                <SummaryCard data={personData} />
              </motion.div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <motion.div variants={itemVariants} className="lg:col-span-1">
                <DistributionChart data={personData} />
              </motion.div>
              <motion.div variants={itemVariants} className="lg:col-span-2">
                <Heatmap data={personData} />
              </motion.div>
            </div>

            <motion.div variants={itemVariants} className="pt-10">
              <div className="flex items-center gap-4 mb-6">
                <h2 className="text-2xl font-bold bg-white px-4 py-2 rounded-xl shadow-sm border border-neutral-100 relative inline-block text-neutral-800">
                  <span className="absolute -left-2 -bottom-2 w-full h-full bg-neo-lavender rounded-xl -z-10"></span>
                  Overall Organization Analytics
                </h2>
                <div className="h-px bg-neutral-200 flex-1"></div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="bg-white lg:col-span-1">
                  <CardHeader className="pb-2">
                    <CardTitle>Average Engagement</CardTitle>
                    <p className="text-sm text-neutral-500 mt-1">Global average over time</p>
                  </CardHeader>
                  <CardContent className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={overallTimeline} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorEng" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--color-neo-mint)" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="var(--color-neo-mint)" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis dataKey="second" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#9CA3AF' }} />
                        <YAxis domain={[0, 3]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#9CA3AF' }} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }} />
                        <Area type="monotone" dataKey="engagement" stroke="var(--color-chart-1)" fillOpacity={1} fill="url(#colorEng)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <ComparisonChart data={overallStats} />
              </div>
            </motion.div>

          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
