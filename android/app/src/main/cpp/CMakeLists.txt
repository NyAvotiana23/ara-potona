# On-device speech to text for voice notes: whisper.cpp, built from a pinned release.
cmake_minimum_required(VERSION 3.22.1)
project(arapotona_whisper C CXX)

# Downloaded and unpacked by hand rather than with FetchContent, whose final folder rename fails
# on Windows while an antivirus scans the fresh files. The hash makes the build fail if the
# archive ever changes behind the tag.
set(WHISPER_VERSION 1.9.6)
set(WHISPER_ARCHIVE ${CMAKE_BINARY_DIR}/whisper-${WHISPER_VERSION}.tar.gz)
set(WHISPER_DIR ${CMAKE_BINARY_DIR}/whisper-src/whisper.cpp-${WHISPER_VERSION})
if(NOT EXISTS ${WHISPER_DIR}/CMakeLists.txt)
  file(
    DOWNLOAD https://github.com/ggml-org/whisper.cpp/archive/refs/tags/v${WHISPER_VERSION}.tar.gz
    ${WHISPER_ARCHIVE}
    EXPECTED_HASH SHA256=7ab15dc88022d2425ad94dcffd8abbf1b6d7018089b4e48d6b40780738e0b445
  )
  file(ARCHIVE_EXTRACT INPUT ${WHISPER_ARCHIVE} DESTINATION ${CMAKE_BINARY_DIR}/whisper-src)
endif()
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_SERVER OFF CACHE BOOL "" FORCE)
# ponytail: one baseline build per ABI (no ARMv8.2 fp16 variant), so it runs on every arm64
# phone; ship a second fp16 library chosen at runtime if transcription is too slow.
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
# ggml's own thread pool: no libomp.so to ship.
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
add_subdirectory(${WHISPER_DIR} whisper-build)

add_library(arapotona_whisper SHARED whisper_jni.c)
target_link_libraries(arapotona_whisper PRIVATE whisper log)
