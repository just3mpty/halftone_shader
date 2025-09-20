import React, { useRef, useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OrthographicCamera } from "@react-three/drei";

type Props = {
    src?: string;
    spacing?: number;
    maxInfluence?: number;
    bgColor?: [number, number, number];
};

function HalftoneMesh({
    src = "/water.webm",
    spacing = 12,
    maxInfluence = 300,
}: Props) {
    const meshRef = useRef<THREE.Mesh | null>(null);
    const materialRef = useRef<THREE.ShaderMaterial | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const textureRef = useRef<THREE.VideoTexture | null>(null);
    const { size, pointer } = useThree();

    /**
     * Colors setup
     * Black and White are used for the halftone effect.
     */
    const { bgColor, pointColor } = useMemo(() => {
        return {
            bgColor: [1.0, 1.0, 1.0], // White (#fff)
            pointColor: [0.0, 0.0, 0.0], // Black (#000)
        };
    }, []);

    /**
     * Create a plane geometry that matches the viewport size.
     * This will display the video texture with the halftone shader.
     */
    const geometry = useMemo(
        () => new THREE.PlaneGeometry(size.width, size.height),
        [size.width, size.height]
    );

    /**
     * Load the video as a texture.
     * This sets up the video element, attaches it to a Three.js VideoTexture,
     * and ensures cleanup on unmount.
     */
    useEffect(() => {
        const vid = document.createElement("video");
        vid.src = src;
        vid.loop = true;
        vid.muted = true;
        vid.playsInline = true;
        vid.crossOrigin = "anonymous";

        const play = () => vid.play().catch(() => {});
        vid.addEventListener("canplay", play);
        vid.load();
        play();

        videoRef.current = vid;
        const tex = new THREE.VideoTexture(vid);
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.format = THREE.RGBFormat;
        textureRef.current = tex;

        return () => {
            if (textureRef.current) {
                textureRef.current.dispose();
                textureRef.current = null;
            }
            if (videoRef.current) {
                videoRef.current.pause();
                videoRef.current.src = "";
                videoRef.current.load();
                videoRef.current = null;
            }
        };
    }, [src]);

    /**
     * Custom ShaderMaterial. The vertex shader passes UV coordinates. The fragment shader applies a halftone effect based on brightness values from the video texture. */
    const material = useMemo(() => {
        const uniforms = {
            uTexture: { value: null as THREE.Texture | null },
            upointer: { value: new THREE.Vector2(0, 0) },
            uSpacing: { value: spacing },
            uResolution: { value: new THREE.Vector2(1, 1) },
            uMaxInfluence: { value: maxInfluence },
            uBg: { value: new THREE.Vector3(...bgColor) },
            uPointColor: { value: new THREE.Vector3(...pointColor) },
        };

        const vertexShader = /* glsl */ `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `;

        const fragmentShader = /* glsl */ `
            precision mediump float;
            varying vec2 vUv;
            uniform sampler2D uTexture;
            uniform vec2 upointer;
            uniform float uSpacing;
            uniform vec2 uResolution;
            uniform float uMaxInfluence;
            uniform vec3 uBg;
            uniform vec3 uPointColor;

            void main() {
                vec2 frag = vUv * uResolution;
                vec3 color = texture2D(uTexture, vUv).rgb;
                float brightness = (color.r + color.g + color.b) / 3.0;
                float darkness = 1.0 - brightness;
                vec2 grid = floor(frag / uSpacing) * uSpacing + uSpacing * 0.5;
                float distCell = length(frag - grid);
                float baseRadius = darkness * (uSpacing * .5);

                // Pointer interaction: increases influence on nearby circles
                float dpointer = distance(frag, upointer);
                float inf = 1.0 + smoothstep(uMaxInfluence, 0.5, dpointer);

                float radius = baseRadius * inf;
                float circle = step(distCell, radius);

                vec3 final = mix(uBg, uPointColor, circle);

                gl_FragColor = vec4(final, 1.0);
            }
        `;

        return new THREE.ShaderMaterial({
            uniforms,
            vertexShader,
            fragmentShader,
            depthWrite: false,
        });
    }, [spacing, maxInfluence, bgColor, pointColor]);

    /**
     * Attach material to ref and dispose when unmounted.
     */
    useEffect(() => {
        materialRef.current = material;
        return () => {
            material.dispose();
            materialRef.current = null;
        };
    }, [material]);

    /**
     * Animate uniforms on each frame:
     * - Update resolution and colors.
     * - Smoothly interpolate pointer position for interaction.
     */
    const smoothedPointer = useRef(new THREE.Vector2(0, 0));
    useFrame(() => {
        const mat = materialRef.current;
        if (!mat) return;

        if (textureRef.current) {
            mat.uniforms.uTexture.value = textureRef.current;
        }
        mat.uniforms.uResolution.value.set(size.width, size.height);
        mat.uniforms.uBg.value.set(...bgColor);
        mat.uniforms.uPointColor.value.set(...pointColor);

        const targetX = (pointer.x * 0.5 + 0.5) * size.width;
        const targetY = (pointer.y * 0.5 + 0.5) * size.height;

        smoothedPointer.current.lerp(new THREE.Vector2(targetX, targetY), 0.1);
        mat.uniforms.upointer.value.copy(smoothedPointer.current);
    });

    return (
        <>
            <OrthographicCamera
                makeDefault
                left={-size.width / 2}
                right={size.width / 2}
                top={size.height / 2}
                bottom={-size.height / 2}
                near={-1000}
                far={1000}
                position={[0, 0, 10]}
            />
            <mesh ref={meshRef} geometry={geometry} material={material} />
        </>
    );
}

export default HalftoneMesh;
