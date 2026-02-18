
import React, { useEffect, useRef } from 'react';
import { InspectionResult } from '../types';

interface Props {
  result: InspectionResult;
  width: number;
  height: number;
  mode: 'cad' | 'scan';
}

const VisualizationOverlay: React.FC<Props> = ({ result, width, height, mode }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current || !result) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    const formatNum = (val: any, decimals: number = 1) => {
      if (val === null || val === undefined || isNaN(val)) return "0.0";
      return typeof val === 'number' ? val.toFixed(decimals) : "0.0";
    };

    const drawBlueprintArrow = (x1: number, y1: number, x2: number, y2: number, color: string, label: string) => {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const headlen = 6;
      
      // Extension lines
      ctx.setLineDash([2, 2]);
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.3)';
      ctx.lineWidth = 1;
      
      // Draw perpendicular extension lines
      const extLen = 15;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - extLen * Math.cos(angle + Math.PI/2), y1 - extLen * Math.sin(angle + Math.PI/2));
      ctx.stroke();
      
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - extLen * Math.cos(angle + Math.PI/2), y2 - extLen * Math.sin(angle + Math.PI/2));
      ctx.stroke();

      // Dimension Line
      ctx.setLineDash([]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Start Arrowhead
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + headlen * Math.cos(angle + Math.PI/6), y1 + headlen * Math.sin(angle + Math.PI/6));
      ctx.lineTo(x1 + headlen * Math.cos(angle - Math.PI/6), y1 + headlen * Math.sin(angle - Math.PI/6));
      ctx.fillStyle = color;
      ctx.fill();

      // End Arrowhead
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headlen * Math.cos(angle - Math.PI/6), y2 - headlen * Math.sin(angle - Math.PI/6));
      ctx.lineTo(x2 - headlen * Math.cos(angle + Math.PI/6), y2 - headlen * Math.sin(angle + Math.PI/6));
      ctx.fill();

      // Label
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      ctx.font = 'bold 8px "JetBrains Mono"';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(mx - tw/2 - 2, my - 12, tw + 4, 10);
      ctx.fillStyle = '#60a5fa';
      ctx.fillText(label, mx - tw/2, my - 4);
    };

    const drawInspectionArrow = (x1: number, y1: number, x2: number, y2: number, color: string, label: string) => {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const headlen = 8;
      
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.shadowBlur = 4;
      ctx.shadowColor = color;
      
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // End Arrowhead
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headlen * Math.cos(angle - Math.PI / 6), y2 - headlen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(x2 - headlen * Math.cos(angle + Math.PI / 6), y2 - headlen * Math.sin(angle + Math.PI / 6));
      ctx.fillStyle = color;
      ctx.fill();

      // Result Badge
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      ctx.font = 'bold 8px "JetBrains Mono"';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.95)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(mx - tw/2 - 4, my - 16, tw + 8, 12, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillText(label, mx - tw/2, my - 7);
    };

    if (mode === 'scan' && result.defects) {
      result.defects.forEach((defect) => {
        if (!defect.affected_region_mm) return;
        const { x, y, width: w, height: h } = defect.affected_region_mm;
        const px = (x / 100) * width;
        const py = (y / 100) * height;
        const pw = (w / 100) * width;
        const ph = (h / 100) * height;

        ctx.shadowBlur = 10;
        ctx.shadowColor = 'rgba(239, 68, 68, 0.5)';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 2]);
        ctx.strokeRect(px, py, pw, ph);
        ctx.shadowBlur = 0;
        ctx.setLineDash([]);

        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 8px "Inter"';
        const txt = ` ${(defect.type || 'DEFECT').replace('_', ' ')} `;
        ctx.fillRect(px, py - 12, ctx.measureText(txt).width + 2, 12);
        ctx.fillStyle = 'white';
        ctx.fillText(txt, px + 1, py - 3);
      });
    }

    const allMeasurements = (result.defects || []).flatMap(d => d.measurements || []);
    allMeasurements.forEach((m) => {
      if (mode === 'cad' && m.cad_start && m.cad_end) {
        const sx = (m.cad_start.x / 100) * width;
        const sy = (m.cad_start.y / 100) * height;
        const ex = (m.cad_end.x / 100) * width;
        const ey = (m.cad_end.y / 100) * height;
        drawBlueprintArrow(sx, sy, ex, ey, '#60a5fa', `${m.cad_val || 0}${m.unit || 'mm'}`);
      } else if (mode === 'scan' && m.scan_start && m.scan_end) {
        const sx = (m.scan_start.x / 100) * width;
        const sy = (m.scan_start.y / 100) * height;
        const ex = (m.scan_end.x / 100) * width;
        const ey = (m.scan_end.y / 100) * height;
        const mColor = Math.abs(m.deviation_from_nominal_pct ?? 0) > 2 ? '#f87171' : '#fbbf24';
        drawInspectionArrow(
          sx, 
          sy, 
          ex, 
          ey, 
          mColor, 
          `${m.scan_val || 0}${m.unit || 'mm'} Δ:${formatNum(m.deviation_from_nominal_pct, 1)}%`
        );
      }
    });

  }, [result, width, height, mode]);

  return (
    <canvas 
      ref={canvasRef} 
      className="absolute top-0 left-0 pointer-events-none z-10 w-full h-full"
      style={{ width: '100%', height: '100%' }}
    />
  );
};

export default VisualizationOverlay;
