"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Scale,
  Camera,
  Plus,
  Trash2,
  Lock,
  GitCompare,
  Loader2,
  CheckCircle2
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from "recharts";
import { supabase } from "@/lib/supabase/client";
import { UserProfile } from "@/lib/auth/authContext";

export interface BodyMeasurementRow {
  id: string;
  measurement_type: "weight" | "waist" | "hips" | "chest" | "arms" | "thighs";
  value: number;
  unit: string;
  recorded_at: string;
  source: "self_reported" | "verified";
  notes?: string;
}

export interface ProgressPhotoRow {
  id: string;
  angle: "front" | "side" | "back";
  storage_path: string;
  program_week?: number | null;
  milestone?: string | null;
  note?: string | null;
  taken_at: string;
  signedUrl?: string;
}

export const BodyMeasurementsAndPhotos: React.FC<{
  user: UserProfile | null;
  currentWeek: number;
}> = ({ user, currentWeek }) => {
  // Measurements state
  const [measurements, setMeasurements] = useState<BodyMeasurementRow[]>([]);
  const [selectedMetric, setSelectedMetric] = useState<BodyMeasurementRow["measurement_type"]>("weight");
  const [newVal, setNewVal] = useState("");
  const [newNote, setNewNote] = useState("");
  const [savingMeasurement, setSavingMeasurement] = useState(false);

  // Photos state
  const [photos, setPhotos] = useState<ProgressPhotoRow[]>([]);
  const [photoAngle, setPhotoAngle] = useState<"front" | "side" | "back">("front");
  const [photoNote, setPhotoNote] = useState("");
  const [photoDate, setPhotoDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [compareIds, setCompareIds] = useState<[string | null, string | null]>([null, null]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    if (supabase && !user.isDemoAccount) {
      const [{ data: mData }, { data: pData }] = await Promise.all([
        supabase
          .from("body_measurements")
          .select("*")
          .eq("user_id", user.id)
          .order("recorded_at", { ascending: true }),
        supabase
          .from("progress_photos")
          .select("*")
          .eq("user_id", user.id)
          .order("taken_at", { ascending: false })
      ]);

      if (mData) setMeasurements(mData as BodyMeasurementRow[]);

      if (pData) {
        const withUrls = await Promise.all(
          pData.map(async (p: any) => {
            const { data: signed } = await supabase!.storage
              .from("progress-photos")
              .createSignedUrl(p.storage_path, 3600);
            return { ...p, signedUrl: signed?.signedUrl };
          })
        );
        setPhotos(withUrls);
      }
    } else if (typeof window !== "undefined") {
      try {
        setMeasurements(JSON.parse(localStorage.getItem(`sr_measurements_${user.id}`) || "[]"));
        setPhotos(JSON.parse(localStorage.getItem(`sr_photos_${user.id}`) || "[]"));
      } catch {}
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsed = parseFloat(newVal);
    if (!parsed || parsed <= 0) return;

    setSavingMeasurement(true);
    const unit = selectedMetric === "weight" ? "kg" : "cm";
    const row: BodyMeasurementRow = {
      id: `bm_${Date.now()}`,
      measurement_type: selectedMetric,
      value: parsed,
      unit,
      recorded_at: new Date().toISOString(),
      source: "self_reported",
      notes: newNote.trim() || undefined
    };

    if (supabase && !user.isDemoAccount) {
      const { data, error } = await supabase
        .from("body_measurements")
        .insert({
          user_id: user.id,
          measurement_type: row.measurement_type,
          value: row.value,
          unit: row.unit,
          recorded_at: row.recorded_at,
          source: "self_reported",
          notes: row.notes || null
        })
        .select()
        .single();
      if (!error && data) {
        setMeasurements((prev) => [...prev, data as BodyMeasurementRow]);
      }
    } else {
      const updated = [...measurements, row];
      setMeasurements(updated);
      localStorage.setItem(`sr_measurements_${user.id}`, JSON.stringify(updated));
    }

    setNewVal("");
    setNewNote("");
    setSavingMeasurement(false);
    setStatusMsg("Measurement saved.");
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingPhoto(true);
    setStatusMsg(null);

    try {
      const ext = file.name.split(".").pop() || "jpg";
      const storagePath = `${user.id}/${Date.now()}_${photoAngle}.${ext}`;

      if (supabase && !user.isDemoAccount) {
        const { error: upErr } = await supabase.storage
          .from("progress-photos")
          .upload(storagePath, file, { upsert: false });

        if (upErr) throw upErr;

        const { data: inserted, error: dbErr } = await supabase
          .from("progress_photos")
          .insert({
            user_id: user.id,
            angle: photoAngle,
            storage_path: storagePath,
            program_week: currentWeek,
            note: photoNote.trim() || null,
            taken_at: photoDate
          })
          .select()
          .single();

        if (dbErr) throw dbErr;

        const { data: signed } = await supabase.storage
          .from("progress-photos")
          .createSignedUrl(storagePath, 3600);

        setPhotos((prev) => [{ ...inserted, signedUrl: signed?.signedUrl }, ...prev]);
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          const item: ProgressPhotoRow = {
            id: `ph_${Date.now()}`,
            angle: photoAngle,
            storage_path: storagePath,
            program_week: currentWeek,
            note: photoNote.trim() || null,
            taken_at: photoDate,
            signedUrl: String(reader.result)
          };
          const updated = [item, ...photos];
          setPhotos(updated);
          localStorage.setItem(`sr_photos_${user.id}`, JSON.stringify(updated));
        };
        reader.readAsDataURL(file);
      }

      setPhotoNote("");
      setStatusMsg("Private progress photo saved securely.");
    } catch (err: any) {
      setStatusMsg("Upload failed: " + (err.message || "Unknown error"));
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleDeletePhoto = async (photo: ProgressPhotoRow) => {
    if (!user) return;
    if (supabase && !user.isDemoAccount) {
      await supabase.storage.from("progress-photos").remove([photo.storage_path]);
      await supabase.from("progress_photos").delete().eq("id", photo.id).eq("user_id", user.id);
    } else {
      const updated = photos.filter((p) => p.id !== photo.id);
      localStorage.setItem(`sr_photos_${user.id}`, JSON.stringify(updated));
    }
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    setCompareIds((prev) => [prev[0] === photo.id ? null : prev[0], prev[1] === photo.id ? null : prev[1]]);
  };

  const filteredSeries = measurements
    .filter((m) => m.measurement_type === selectedMetric)
    .map((m) => ({
      date: new Date(m.recorded_at).toLocaleDateString("en-GB", { month: "short", day: "numeric" }),
      value: Number(m.value)
    }));

  const compareBefore = photos.find((p) => p.id === compareIds[0]);
  const compareAfter = photos.find((p) => p.id === compareIds[1]);

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="p-3 rounded-2xl bg-[#28DACC]/15 border border-[#28DACC]/40 text-xs text-[#28DACC] flex items-center gap-2">
          <CheckCircle2 size={15} />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* SECTION D: BODY MEASUREMENTS */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-[#28525B] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#28DACC] flex items-center gap-1.5">
              <Scale size={14} /> Body Measurements
            </div>
            <h3 className="text-base font-bold text-[#F4F9FA] mt-0.5">
              Self-Reported Measurements &amp; Trends
            </h3>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["weight", "waist", "hips", "chest", "arms", "thighs"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMetric(m)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-mono capitalize transition-colors ${
                  selectedMetric === m
                    ? "bg-[#28DACC] text-[#07151D] font-bold"
                    : "bg-[#102831] text-[#A8C5CA] border border-[#28525B]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleAddMeasurement} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="number"
            step="0.1"
            value={newVal}
            onChange={(e) => setNewVal(e.target.value)}
            placeholder={`Enter ${selectedMetric} (${selectedMetric === "weight" ? "kg" : "cm"})`}
            className="h-10 px-3 rounded-xl bg-[#07151D] border border-[#28525B] text-xs text-[#F4F9FA] focus:border-[#28DACC] focus:outline-none"
            required
          />
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Optional note (e.g. morning fasted)"
            className="h-10 px-3 rounded-xl bg-[#07151D] border border-[#28525B] text-xs text-[#F4F9FA] focus:border-[#28DACC] focus:outline-none"
          />
          <button
            type="submit"
            disabled={savingMeasurement}
            className="h-10 px-4 rounded-xl bg-[#28DACC] text-[#07151D] font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#41E9DC]"
          >
            <Plus size={14} />
            <span>{savingMeasurement ? "Saving..." : `Log ${selectedMetric}`}</span>
          </button>
        </form>

        {filteredSeries.length > 0 ? (
          <div className="h-44 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E3B44" />
                <XAxis dataKey="date" stroke="#A8C5CA" fontSize={11} />
                <YAxis stroke="#A8C5CA" fontSize={11} domain={["auto", "auto"]} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0B2028", borderColor: "#28525B", fontSize: 12 }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#28DACC"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "#28DACC" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-[#07151D]/60 border border-[#28525B]/40 text-xs text-[#A8C5CA] text-center">
            No {selectedMetric} entries recorded yet. Log your first measurement above to chart real progress.
          </div>
        )}
      </div>

      {/* SECTION E: PRIVATE WEEKLY PROGRESS PHOTOS */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-[#28525B] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#28DACC] flex items-center gap-1.5">
              <Camera size={14} /> Private Weekly Progress Photos
            </div>
            <h3 className="text-base font-bold text-[#F4F9FA] mt-0.5">
              Optional Visual Journal
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#102831] border border-[#28525B] text-[10px] font-mono text-[#28DA8B]">
            <Lock size={11} /> Private Storage (Owner Only)
          </span>
        </div>

        <p className="text-[11px] text-[#A8C5CA] leading-relaxed">
          Progress photos are optional, stored privately inside your personal access-controlled bucket, and never shared publicly or altered by AI.
        </p>

        {/* Upload controls */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center">
          <select
            value={photoAngle}
            onChange={(e) => setPhotoAngle(e.target.value as any)}
            className="h-10 px-3 rounded-xl bg-[#07151D] border border-[#28525B] text-xs text-[#F4F9FA]"
          >
            <option value="front">Front Angle</option>
            <option value="side">Side Angle</option>
            <option value="back">Back Angle</option>
          </select>
          <input
            type="date"
            value={photoDate}
            onChange={(e) => setPhotoDate(e.target.value)}
            className="h-10 px-3 rounded-xl bg-[#07151D] border border-[#28525B] text-xs text-[#F4F9FA]"
          />
          <input
            type="text"
            value={photoNote}
            onChange={(e) => setPhotoNote(e.target.value)}
            placeholder="Milestone note (optional)"
            className="h-10 px-3 rounded-xl bg-[#07151D] border border-[#28525B] text-xs text-[#F4F9FA]"
          />
          <label className="h-10 px-4 rounded-xl bg-[#673DE6] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90">
            {uploadingPhoto ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
            <span>{uploadingPhoto ? "Uploading..." : "Upload Photo"}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              disabled={uploadingPhoto}
              className="hidden"
            />
          </label>
        </div>

        {/* Before / After Compare Panel */}
        {compareBefore && compareAfter && (
          <div className="p-4 rounded-2xl bg-[#07151D] border border-[#28DACC]/40 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-[#28DACC]">
              <span className="flex items-center gap-1.5">
                <GitCompare size={14} /> Side-by-Side Comparison
              </span>
              <button
                type="button"
                onClick={() => setCompareIds([null, null])}
                className="text-[#A8C5CA] hover:text-white text-[11px]"
              >
                Clear Compare
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[compareBefore, compareAfter].map((item, idx) => (
                <div key={item.id} className="space-y-1">
                  <div className="text-[10px] font-mono text-[#A8C5CA]">
                    {idx === 0 ? "BEFORE" : "AFTER"} · {item.taken_at} ({item.angle})
                  </div>
                  {item.signedUrl && (
                    <img
                      src={item.signedUrl}
                      alt={item.angle}
                      className="w-full h-56 object-cover rounded-xl border border-[#28525B]"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Photo Gallery */}
        {photos.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {photos.map((p) => {
              const isSelectedCompare = compareIds[0] === p.id || compareIds[1] === p.id;
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl overflow-hidden border bg-[#07151D] ${
                    isSelectedCompare ? "border-[#28DACC]" : "border-[#28525B]"
                  }`}
                >
                  {p.signedUrl ? (
                    <img
                      src={p.signedUrl}
                      alt={`${p.angle} progress`}
                      className="w-full h-40 object-cover"
                    />
                  ) : (
                    <div className="w-full h-40 flex items-center justify-center text-xs text-[#A8C5CA]">
                      Signed URL unavailable
                    </div>
                  )}
                  <div className="p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#28DACC]">
                      <span className="uppercase">{p.angle} · W{p.program_week || 1}</span>
                      <span className="text-[#A8C5CA]">{p.taken_at}</span>
                    </div>
                    {p.note && <p className="text-[11px] text-[#F4F9FA] truncate">{p.note}</p>}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCompareIds((prev) =>
                            !prev[0] ? [p.id, prev[1]] : !prev[1] ? [prev[0], p.id] : [p.id, null]
                          )
                        }
                        className="text-[10px] font-semibold text-[#28DACC] hover:underline"
                      >
                        {isSelectedCompare ? "Selected" : "Compare"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(p)}
                        className="text-[#FF5C5C] hover:opacity-80 p-1"
                        aria-label="Delete photo"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-[#07151D]/60 border border-[#28525B]/40 text-xs text-[#A8C5CA] text-center">
            No progress photos uploaded yet.
          </div>
        )}
      </div>
    </div>
  );
};
