import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BsMicFill,
  BsMicMuteFill,
  BsCameraVideoFill,
  BsCameraVideoOffFill,
  BsTelephoneFill,
  BsTelephoneXFill,
  BsArrowRepeat,
  BsArrowsFullscreen,
} from "react-icons/bs";
import type { CallState } from "@/context/videoCallProvider";

interface Props {
  call: CallState | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  muted: boolean;
  cameraOff: boolean;
  mirrored: boolean;
  onAccept: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onSwitchCamera: () => void;
}

// Laptop / PC: wide screen with a mouse or trackpad. Phones and tablets don't match.
const DESKTOP_QUERY =
  "(min-width: 768px) and (hover: hover) and (pointer: fine)";

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia(DESKTOP_QUERY).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const update = () => setIsDesktop(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return isDesktop;
};

// Camera count is only reliable after permission is given, so re-check per stream
const useHasMultipleCameras = (stream: MediaStream | null) => {
  const [hasMultiple, setHasMultiple] = useState(false);

  useEffect(() => {
    if (!stream) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) =>
        setHasMultiple(
          devices.filter((d) => d.kind === "videoinput").length > 1,
        ),
      )
      .catch((err) => console.warn("Could not list cameras:", err));
  }, [stream]);

  return hasMultiple;
};

const attach =
  (stream: MediaStream | null) => (el: HTMLVideoElement | null) => {
    if (el && el.srcObject !== stream) el.srcObject = stream;
  };

const Avatar: React.FC<{ name: string; picture?: string }> = ({
  name,
  picture,
}) =>
  picture ? (
    <img
      src={picture}
      alt={name}
      className="w-36 h-36 rounded-full object-cover border-4 border-white/20"
    />
  ) : (
    <div className="w-36 h-36 rounded-full bg-indigo-500 text-white text-5xl flex items-center justify-center">
      {name.charAt(0).toUpperCase()}
    </div>
  );

const NameTag: React.FC<{ text: string }> = ({ text }) => (
  <span className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-3 py-1 text-sm font-medium text-white">
    {text}
  </span>
);

const Control: React.FC<{
  label: string;
  onClick: () => void;
  className?: string;
  disabled?: boolean;
  children: React.ReactNode;
}> = ({
  label,
  onClick,
  className = "bg-white/15 hover:bg-white/25",
  disabled,
  children,
}) => (
  <div className="flex flex-col items-center gap-1">
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`w-14 h-14 rounded-full text-white flex items-center justify-center transition-colors disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
    <span className="text-[11px] text-white/70">{label}</span>
  </div>
);

const VideoCallModal: React.FC<Props> = (props) => {
  const { call, localStream, remoteStream, muted, cameraOff } = props;
  const [seconds, setSeconds] = useState(0);
  const connected = call?.status === "connected";
  const isDesktop = useIsDesktop();
  const hasMultipleCameras = useHasMultipleCameras(localStream);
  const canFlip = !isDesktop && hasMultipleCameras;

  useEffect(() => {
    if (!connected) return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [connected]);

  const time = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const statusText = {
    calling: "Calling…",
    incoming: "Incoming video call",
    connecting: "Connecting…",
    connected: time,
    ended: call?.note,
  };
  const name = call?.peer.name || "User";

  return createPortal(
    <AnimatePresence>
      {call && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-label={`Video call with ${name}`}
          className="fixed inset-0 z-[100] bg-gray-950 flex flex-col"
        >
          <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            <div
              className={
                isDesktop
                  ? "px-4 py-3"
                  : "absolute top-0 inset-x-0 z-10 p-4 bg-gradient-to-b from-black/70 to-transparent"
              }
            >
              <h2 className="text-white text-lg font-semibold">{name}</h2>
              <p className="text-sm text-white/80" aria-live="polite">
                {statusText[call.status]}
              </p>
            </div>

            <div
              className={`relative flex-1 min-h-0 ${
                isDesktop
                  ? `grid gap-3 px-3 pb-3 ${localStream ? "grid-cols-2" : "grid-cols-1"}`
                  : ""
              }`}
            >
              {/* Other person: left column on desktop, full screen on mobile */}
              <div
                className={
                  isDesktop
                    ? "relative min-h-0 overflow-hidden rounded-2xl bg-gray-900"
                    : "absolute inset-0"
                }
              >
                {remoteStream && (
                  <video
                    ref={attach(remoteStream)}
                    autoPlay
                    playsInline
                    className="absolute inset-0 w-full h-full object-contain"
                  />
                )}
                {!connected && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Avatar name={name} picture={call.peer.picture} />
                  </div>
                )}
                {isDesktop && <NameTag text={name} />}
              </div>

              {/* You: right column on desktop, small preview on mobile */}
              {localStream && (
                <div
                  className={
                    isDesktop
                      ? "relative min-h-0 overflow-hidden rounded-2xl border-2 border-indigo-400 bg-gray-800"
                      : "absolute bottom-4 right-4 w-28 h-40 sm:w-40 sm:h-56 rounded-2xl overflow-hidden border-2 border-white/30 bg-gray-800"
                  }
                >
                  <video
                    ref={attach(localStream)}
                    autoPlay
                    playsInline
                    muted
                    className={`absolute inset-0 w-full h-full ${isDesktop ? "object-contain" : "object-cover"} ${props.mirrored ? "-scale-x-100" : ""} ${cameraOff ? "opacity-0" : ""}`}
                  />
                  {cameraOff && (
                    <p className="absolute inset-0 flex items-center justify-center text-sm text-white/70">
                      Camera off
                    </p>
                  )}
                  {isDesktop && (
                    <NameTag text={muted ? "You (muted)" : "You"} />
                  )}
                </div>
              )}
            </div>
          </div>

          {call.status !== "ended" && (
            <div className="bg-gray-900 py-4 flex justify-center gap-4 sm:gap-6">
              {call.status === "incoming" ? (
                <>
                  <Control
                    label="Decline"
                    onClick={props.onEnd}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    <BsTelephoneXFill size={20} />
                  </Control>
                  <Control
                    label="Accept"
                    onClick={props.onAccept}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <BsTelephoneFill size={20} />
                  </Control>
                </>
              ) : (
                <>
                  <Control
                    label={muted ? "Unmute" : "Mute"}
                    onClick={props.onToggleMute}
                    disabled={!localStream}
                  >
                    {muted ? (
                      <BsMicMuteFill size={20} />
                    ) : (
                      <BsMicFill size={20} />
                    )}
                  </Control>
                  <Control
                    label="Camera"
                    onClick={props.onToggleCamera}
                    disabled={!localStream}
                  >
                    {cameraOff ? (
                      <BsCameraVideoOffFill size={20} />
                    ) : (
                      <BsCameraVideoFill size={20} />
                    )}
                  </Control>
                  {canFlip && (
                    <Control label="Flip" onClick={props.onSwitchCamera}>
                      <BsArrowRepeat size={20} />
                    </Control>
                  )}
                  {!!document.documentElement.requestFullscreen && (
                    <Control
                      label="Full screen"
                      onClick={() =>
                        document.fullscreenElement
                          ? document.exitFullscreen()
                          : document.documentElement.requestFullscreen()
                      }
                    >
                      <BsArrowsFullscreen size={18} />
                    </Control>
                  )}
                  <Control
                    label="End"
                    onClick={props.onEnd}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    <BsTelephoneXFill size={20} />
                  </Control>
                </>
              )}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

export default VideoCallModal;
