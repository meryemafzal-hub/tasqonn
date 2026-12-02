"use client";
import { useRef, useState } from "react";
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform, } from "framer-motion";
import { cn } from "@/lib/utils";
/**
 * SpatialCard — a floating glass panel that tilts in 3D toward the cursor
 * with a specular glare that tracks the pointer.
 */
export function SpatialCard({ children, className, tilt = 4, glare = true, }) {
    const ref = useRef(null);
    const px = useMotionValue(0.5);
    const py = useMotionValue(0.5);
    const sx = useSpring(px, { stiffness: 120, damping: 18, mass: 0.4 });
    const sy = useSpring(py, { stiffness: 120, damping: 18, mass: 0.4 });
    const rotateX = useTransform(sy, [0, 1], [tilt, -tilt]);
    const rotateY = useTransform(sx, [0, 1], [-tilt, tilt]);
    const gx = useTransform(sx, [0, 1], ["0%", "100%"]);
    const gy = useTransform(sy, [0, 1], ["0%", "100%"]);
    const glareBg = useMotionTemplate `radial-gradient(560px circle at ${gx} ${gy}, rgba(255,255,255,0.10), transparent 44%)`;
    const [hovering, setHovering] = useState(false);
    function onPointerMove(event) {
        const rect = ref.current?.getBoundingClientRect();
        if (!rect || rect.width === 0)
            return;
        px.set((event.clientX - rect.left) / rect.width);
        py.set((event.clientY - rect.top) / rect.height);
    }
    function onPointerLeave() {
        px.set(0.5);
        py.set(0.5);
        setHovering(false);
    }
    return (<div className="[perspective:1100px]">
      <motion.div ref={ref} onPointerMove={onPointerMove} onPointerEnter={() => setHovering(true)} onPointerLeave={onPointerLeave} style={{ rotateX, rotateY, transformStyle: "preserve-3d" }} className={cn("spatial relative h-full", className)}>
        {children}
        {glare && (<motion.div aria-hidden style={{ background: glareBg, opacity: hovering ? 1 : 0 }} className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-500"/>)}
      </motion.div>
    </div>);
}
