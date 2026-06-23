import { Muxer, ArrayBufferTarget } from "mp4-muxer";

export class Mp4MuxerWriter {
  private muxer: any;

  constructor(width: number, height: number, _fps: number) {
    this.muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: {
        codec: "avc",
        width: width,
        height: height,
      },
      fastStart: "in-memory",
    });
  }

  public writeVideoChunk(chunk: EncodedVideoChunk, metadata: any): void {
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);

    this.muxer.addVideoChunk(
      {
        data: data,
        type: chunk.type === "key" ? "key" : "delta",
        timestamp: chunk.timestamp,
        duration: chunk.duration || 0,
      },
      metadata
    );
  }

  public finalize(): Blob {
    this.muxer.finalize();
    const buffer = this.muxer.target.buffer;
    return new Blob([buffer], { type: "video/mp4" });
  }
}
