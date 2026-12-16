// JNI bridge for Whisper.java: load a model, transcribe 16 kHz mono float samples, free it.
#include <jni.h>
#include <stdlib.h>
#include <string.h>
#include "whisper.h"

JNIEXPORT jlong JNICALL
Java_mg_arapotona_app_Whisper_load(JNIEnv *env, jclass clazz, jstring model) {
    const char *path = (*env)->GetStringUTFChars(env, model, NULL);
    struct whisper_context_params params = whisper_context_default_params();
    params.use_gpu = false;
    struct whisper_context *ctx = whisper_init_from_file_with_params(path, params);
    (*env)->ReleaseStringUTFChars(env, model, path);
    return (jlong) (intptr_t) ctx;
}

JNIEXPORT void JNICALL
Java_mg_arapotona_app_Whisper_free(JNIEnv *env, jclass clazz, jlong handle) {
    if (handle) whisper_free((struct whisper_context *) (intptr_t) handle);
}

// Returns the text as UTF-8 bytes (NewStringUTF would choke on emoji or a split character),
// or null when whisper fails.
JNIEXPORT jbyteArray JNICALL
Java_mg_arapotona_app_Whisper_transcribe(
    JNIEnv *env, jclass clazz, jlong handle, jfloatArray samples, jint threads) {
    struct whisper_context *ctx = (struct whisper_context *) (intptr_t) handle;
    struct whisper_full_params params = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    params.n_threads = threads;
    params.language = "auto"; // French, Malagasy or English, whatever the note was spoken in
    params.translate = false;
    params.no_timestamps = true;
    params.print_progress = false;
    params.print_realtime = false;
    params.print_special = false;
    params.print_timestamps = false;

    jsize count = (*env)->GetArrayLength(env, samples);
    jfloat *data = (*env)->GetFloatArrayElements(env, samples, NULL);
    int failed = whisper_full(ctx, params, data, count);
    (*env)->ReleaseFloatArrayElements(env, samples, data, JNI_ABORT);
    if (failed) return NULL;

    int segments = whisper_full_n_segments(ctx);
    size_t size = 0;
    for (int i = 0; i < segments; i++) size += strlen(whisper_full_get_segment_text(ctx, i));
    jbyteArray out = (*env)->NewByteArray(env, (jsize) size);
    jsize at = 0;
    for (int i = 0; i < segments; i++) {
        const char *text = whisper_full_get_segment_text(ctx, i);
        jsize n = (jsize) strlen(text);
        (*env)->SetByteArrayRegion(env, out, at, n, (const jbyte *) text);
        at += n;
    }
    return out;
}
