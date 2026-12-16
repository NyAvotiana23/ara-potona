package mg.arapotona.app;

import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.ShortBuffer;
import java.nio.charset.StandardCharsets;

/**
 * Speech to text with whisper.cpp (cpp/whisper_jni.c). The recording is decoded with MediaCodec
 * (WebM/Opus or MP4/AAC, whatever the WebView recorded), mixed to mono, resampled to 16 kHz and
 * transcribed in slices, so an hour-long note never sits whole in memory.
 */
final class Whisper {

    private static final int RATE = 16000;
    /** Five minutes per slice: about 19 MB of samples. */
    private static final int SLICE = RATE * 300;

    /** False on ABIs the library is not built for (32-bit ARM, x86). */
    static final boolean SUPPORTED = loadLibrary();

    private static boolean loadLibrary() {
        try {
            System.loadLibrary("arapotona_whisper");
            return true;
        } catch (UnsatisfiedLinkError e) {
            return false;
        }
    }

    private static native long load(String model);

    private static native void free(long handle);

    private static native byte[] transcribe(long handle, float[] samples, int threads);

    private Whisper() {}

    static String transcribe(File model, File audio) throws IOException {
        long handle = load(model.getAbsolutePath());
        if (handle == 0) throw new IOException("Model cannot be loaded");
        int threads = Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors() - 1));
        StringBuilder text = new StringBuilder();
        try {
            decode(audio, slice -> {
                byte[] bytes = transcribe(handle, slice, threads);
                if (bytes == null) throw new IOException("Transcription failed");
                text.append(new String(bytes, StandardCharsets.UTF_8));
            });
        } finally {
            free(handle);
        }
        return text.toString().trim();
    }

    private interface Slices {
        void accept(float[] samples) throws IOException;
    }

    /** Decodes `audio` to 16 kHz mono floats, handed over SLICE samples at a time. */
    private static void decode(File audio, Slices out) throws IOException {
        MediaExtractor extractor = new MediaExtractor();
        MediaCodec codec = null;
        try {
            extractor.setDataSource(audio.getAbsolutePath());
            int track = -1;
            for (int i = 0; i < extractor.getTrackCount(); i++) {
                String mime = extractor.getTrackFormat(i).getString(MediaFormat.KEY_MIME);
                if (mime != null && mime.startsWith("audio/")) {
                    track = i;
                    break;
                }
            }
            if (track < 0) throw new IOException("No audio track");
            extractor.selectTrack(track);
            MediaFormat format = extractor.getTrackFormat(track);
            codec = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME));
            codec.configure(format, null, null, 0);
            codec.start();

            Resampler resampler = new Resampler(
                format.getInteger(MediaFormat.KEY_SAMPLE_RATE),
                format.getInteger(MediaFormat.KEY_CHANNEL_COUNT),
                out
            );
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            boolean inputDone = false;
            while (true) {
                if (!inputDone) {
                    int in = codec.dequeueInputBuffer(10_000);
                    if (in >= 0) {
                        ByteBuffer buffer = codec.getInputBuffer(in);
                        int size = buffer == null ? -1 : extractor.readSampleData(buffer, 0);
                        if (size < 0) {
                            codec.queueInputBuffer(in, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                            inputDone = true;
                        } else {
                            codec.queueInputBuffer(in, 0, size, extractor.getSampleTime(), 0);
                            extractor.advance();
                        }
                    }
                }
                int index = codec.dequeueOutputBuffer(info, 10_000);
                if (index == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat actual = codec.getOutputFormat();
                    resampler.setFormat(
                        actual.getInteger(MediaFormat.KEY_SAMPLE_RATE),
                        actual.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                    );
                } else if (index >= 0) {
                    ByteBuffer buffer = codec.getOutputBuffer(index);
                    if (buffer != null && info.size > 0) {
                        buffer.position(info.offset).limit(info.offset + info.size);
                        resampler.push(buffer.order(ByteOrder.nativeOrder()).asShortBuffer());
                    }
                    codec.releaseOutputBuffer(index, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break;
                }
            }
            resampler.flush();
        } finally {
            if (codec != null) codec.release();
            extractor.release();
        }
    }

    /** 16-bit PCM, any rate and channel count, to 16 kHz mono floats (linear interpolation). */
    private static final class Resampler {
        private final Slices out;
        private final float[] slice = new float[SLICE];
        private int filled;
        private int channels;
        private double step;
        /** Position of the next output sample, in input samples from `previous`. */
        private double position;
        private float previous;

        Resampler(int rate, int channels, Slices out) {
            this.out = out;
            setFormat(rate, channels);
        }

        void setFormat(int rate, int channels) {
            this.channels = Math.max(1, channels);
            this.step = rate / (double) RATE;
        }

        void push(ShortBuffer pcm) throws IOException {
            while (pcm.remaining() >= channels) {
                float sum = 0;
                for (int c = 0; c < channels; c++) sum += pcm.get();
                float current = sum / channels / 32768f;
                // Emit every output sample that falls between `previous` (0) and `current` (1).
                while (position <= 1) {
                    slice[filled++] = previous + (float) position * (current - previous);
                    position += step;
                    if (filled == SLICE) {
                        out.accept(slice.clone());
                        filled = 0;
                    }
                }
                position -= 1;
                previous = current;
            }
        }

        void flush() throws IOException {
            if (filled > 0) {
                float[] last = new float[filled];
                System.arraycopy(slice, 0, last, 0, filled);
                out.accept(last);
            }
        }
    }
}
