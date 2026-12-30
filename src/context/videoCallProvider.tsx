import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import useSocket from "@/hooks/adda/useSocket";
import VideoCallModal from "@/components/adda/messages/chat/videoCallModal";

export interface CallPeer {
  _id: string;
  name?: string;
  picture?: string;
}

export interface CallState {
  status: "calling" | "incoming" | "connecting" | "connected" | "ended";
  peer: CallPeer;
  note?: string;
}

interface Session {
  callId?: string;
  stream?: MediaStream;
  ice?: RTCIceServer[];
  pc?: RTCPeerConnection;
  pending: RTCIceCandidateInit[];
  accepting?: boolean;
}

const REASONS: Record<string, string> = {
  declined: "Call declined",
  ended: "Call ended",
  "no-answer": "No answer",
  disconnected: "Connection lost",
};

const VideoCallContext = createContext<{ startCall: (peer: CallPeer) => void }>(
  {
    startCall: () => console.error("VideoCallProvider is missing"),
  },
);

export const useVideoCall = () => useContext(VideoCallContext);

export const VideoCallProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { socket } = useSocket() || {};
  const [call, setCall] = useState<CallState | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const session = useRef<Session | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>();

  const setStatus = (status: CallState["status"]) =>
    setCall((c) => c && { ...c, status });

  const cleanup = (note?: string) => {
    const s = session.current;
    session.current = null;
    s?.stream?.getTracks().forEach((t) => t.stop());
    s?.pc?.close();
    setLocalStream(null);
    setRemoteStream(null);
    setMuted(false);
    setCameraOff(false);
    setFacing("user");
    if (document.fullscreenElement) document.exitFullscreen();
    clearTimeout(closeTimer.current);
    if (note) {
      setCall((c) => c && { ...c, status: "ended", note });
      closeTimer.current = setTimeout(() => setCall(null), 2500);
    } else {
      setCall(null);
    }
  };

  const hangUp = () => {
    const id = session.current?.callId;
    if (id) socket?.emit("call:end", { callId: id });
    cleanup();
  };

  // Gets camera, mic and TURN details. Returns false if cancelled meanwhile.
  const prepare = async (s: Session) => {
    const audio = { echoCancellation: true, noiseSuppression: true };
    const stream = await navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user" }, audio })
      .catch((err) => {
        if (err.name === "NotAllowedError") throw err;
        // Camera busy or missing: join with the microphone only
        console.warn("Camera unavailable:", err.name, err.message);
        return navigator.mediaDevices.getUserMedia({ audio });
      });
    if (session.current !== s) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    s.stream = stream;
    setLocalStream(stream);
    try {
      s.ice = await socket.timeout(10000).emitWithAck("call:ice-servers");
    } catch {
      console.error("No reply from the call server at", socket.io.uri);
      throw new Error("NO_SERVER");
    }
    return session.current === s;
  };

  const fail = (s: Session, err: unknown) => {
    console.error("Video call error:", err);
    if (session.current !== s) return;
    if (s.callId) socket.emit("call:end", { callId: s.callId });
    const name = (err as Error)?.name;
    cleanup(
      name === "NotAllowedError"
        ? "Allow camera and microphone access, then try again"
        : (err as Error)?.message === "NO_SERVER"
          ? "Call server did not respond"
          : `Could not connect the call (${name})`,
    );
  };

  const createPeer = (s: Session) => {
    const pc = new RTCPeerConnection({ iceServers: s.ice });
    s.pc = pc;
    s.stream!.getTracks().forEach((t) => pc.addTrack(t, s.stream!));
    pc.onicecandidate = ({ candidate }) => {
      if (candidate)
        socket.emit("call:signal", { callId: s.callId, candidate });
    };
    pc.ontrack = ({ streams }) => setRemoteStream(streams[0]);
    pc.onconnectionstatechange = () => {
      if (session.current !== s) return;
      if (pc.connectionState === "connected") setStatus("connected");
      if (pc.connectionState === "failed") fail(s, new Error("ICE failed"));
    };
    return pc;
  };

  const startCall = async (peer: CallPeer) => {
    if (!socket || session.current) return;
    const s: Session = { pending: [] };
    session.current = s;
    clearTimeout(closeTimer.current);
    setCall({ status: "calling", peer });
    try {
      if (!(await prepare(s))) return;
      socket
        .timeout(10000)
        .emit(
          "call:start",
          { calleeId: peer._id },
          (err: Error | null, res: any) => {
            if (session.current !== s) {
              // Cancelled before the server replied
              if (res?.callId) socket.emit("call:end", { callId: res.callId });
              return;
            }
            if (err || res.error)
              cleanup(res?.error || "Could not start the call");
            else s.callId = res.callId;
          },
        );
    } catch (err) {
      fail(s, err);
    }
  };

  const acceptCall = async () => {
    const s = session.current;
    if (!s || s.accepting) return;
    s.accepting = true;
    setStatus("connecting");
    try {
      if (!(await prepare(s))) return;
      createPeer(s);
      const res = await socket
        .timeout(10000)
        .emitWithAck("call:accept", { callId: s.callId });
      if (session.current === s && res.error) cleanup(res.error);
    } catch (err) {
      fail(s, err);
    }
  };

  useEffect(() => {
    if (!socket) return;

    const onIncoming = ({
      callId,
      caller,
    }: {
      callId: string;
      caller: CallPeer;
    }) => {
      if (session.current) return;
      session.current = { callId, pending: [] };
      clearTimeout(closeTimer.current);
      setCall({ status: "incoming", peer: caller });
    };

    const onAccepted = async ({ callId }: { callId: string }) => {
      const s = session.current;
      if (!s || s.callId !== callId) return;
      setStatus("connecting");
      try {
        const pc = createPeer(s);
        await pc.setLocalDescription(
          await pc.createOffer({ offerToReceiveVideo: true }),
        );
        socket.emit("call:signal", {
          callId,
          description: pc.localDescription,
        });
      } catch (err) {
        fail(s, err);
      }
    };

    const onSignal = async ({ callId, description, candidate }: any) => {
      const s = session.current;
      if (!s?.pc || s.callId !== callId) return;
      const pc = s.pc;
      try {
        if (description) {
          await pc.setRemoteDescription(description);
          for (const c of s.pending.splice(0)) await pc.addIceCandidate(c);
          if (description.type === "offer") {
            await pc.setLocalDescription(await pc.createAnswer());
            socket.emit("call:signal", {
              callId,
              description: pc.localDescription,
            });
          }
        } else if (candidate) {
          if (pc.remoteDescription) await pc.addIceCandidate(candidate);
          else s.pending.push(candidate);
        }
      } catch (err) {
        fail(s, err);
      }
    };

    const onEnded = ({
      callId,
      reason,
    }: {
      callId: string;
      reason: string;
    }) => {
      if (session.current?.callId === callId) cleanup(REASONS[reason]);
    };

    const onDisconnect = () => {
      if (session.current) cleanup("Connection lost");
    };

    socket.on("call:incoming", onIncoming);
    socket.on("call:accepted", onAccepted);
    socket.on("call:signal", onSignal);
    socket.on("call:ended", onEnded);
    socket.on("disconnect", onDisconnect);

    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:accepted", onAccepted);
      socket.off("call:signal", onSignal);
      socket.off("call:ended", onEnded);
      socket.off("disconnect", onDisconnect);
      if (session.current) hangUp();
    };
  }, [socket]);

  const toggleMute = () => {
    session.current?.stream
      ?.getAudioTracks()
      .forEach((t) => (t.enabled = muted));
    setMuted(!muted);
  };

  const toggleCamera = () => {
    session.current?.stream
      ?.getVideoTracks()
      .forEach((t) => (t.enabled = cameraOff));
    setCameraOff(!cameraOff);
  };

  const switchCamera = async () => {
    const s = session.current;
    const old = s?.stream?.getVideoTracks()[0];
    if (!s || !old) return;
    let next: "user" | "environment" =
      facing === "user" ? "environment" : "user";
    old.stop(); // many phones allow only one open camera
    try {
      const open = (mode: string) =>
        navigator.mediaDevices.getUserMedia({ video: { facingMode: mode } });
      const media = await open(next).catch(() => {
        next = facing;
        return open(facing);
      });
      const track = media.getVideoTracks()[0];
      if (session.current !== s) return track.stop();
      track.enabled = !cameraOff;
      await s.pc
        ?.getSenders()
        .find((x) => x.track?.kind === "video")
        ?.replaceTrack(track);
      s.stream = new MediaStream([...s.stream!.getAudioTracks(), track]);
      setLocalStream(s.stream);
      setFacing(next);
    } catch (err) {
      console.error("Could not switch camera:", err);
    }
  };

  return (
    <VideoCallContext.Provider value={{ startCall }}>
      {children}
      <VideoCallModal
        call={call}
        localStream={localStream}
        remoteStream={remoteStream}
        muted={muted}
        cameraOff={cameraOff}
        mirrored={facing === "user"}
        onAccept={acceptCall}
        onEnd={hangUp}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
        onSwitchCamera={switchCamera}
      />
    </VideoCallContext.Provider>
  );
};
