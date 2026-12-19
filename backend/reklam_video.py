"""Reklam videosunu yayina hazirlar (ffmpeg): en cok 30 saniye, dikey 4:5,
kirpmadan (bosluk bulanik zeminle dolar), ses seviyesi dengeli, kapak karesi."""
import os
import re
import shutil
import subprocess
from typing import Dict, List

SURE_MAX = 30
BOYUT_MAX = 100 * 1024 * 1024


class VideoHatasi(ValueError):
    pass


def ffmpeg_yolu() -> str:
    yol = shutil.which("ffmpeg")
    if yol:
        return yol
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def bicim(yol: str) -> str:
    """Yalniz gercek video kaplari acilir; ffmpeg'in liste/bag acan
    bicimleri (m3u8, concat) baska dosya ya da adres okutabilirdi."""
    with open(yol, "rb") as f:
        bas = f.read(16)
    if bas[4:8] in (b"ftyp", b"moov", b"mdat", b"wide", b"free", b"skip"):
        return "mov"
    if bas[:4] == b"\x1a\x45\xdf\xa3":
        return "matroska"
    raise VideoHatasi("Video okunamadı. MP4 ya da MOV deneyin.")


def calistir(arg: List[str], sure: int) -> None:
    try:
        r = subprocess.run([ffmpeg_yolu(), "-hide_banner", "-nostdin", *arg], capture_output=True, timeout=sure)
    except subprocess.TimeoutExpired:
        raise VideoHatasi("Video çok ağır geldi. Daha kısa bir video deneyin.")
    if r.returncode:
        raise VideoHatasi("Video okunamadı. Başka bir video deneyin.")


def hazirla(kaynak: str, klasor: str) -> Dict[str, object]:
    girdi = ["-protocol_whitelist", "file", "-f", bicim(kaynak), "-i", kaynak]
    # Yalniz bilgi okuma: cikti verilmedigi icin ffmpeg hata koduyla biter.
    bilgi = subprocess.run([ffmpeg_yolu(), "-hide_banner", "-nostdin", *girdi], capture_output=True, timeout=30).stderr.decode("utf-8", "replace")
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", bilgi)
    if "Video:" not in bilgi:
        raise VideoHatasi("Bu dosyada görüntü yok.")
    toplam = int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else 0.0
    if m and toplam < 1:
        raise VideoHatasi("Video çok kısa.")
    sesli = "Audio:" in bilgi
    video, kapak = os.path.join(klasor, "video.mp4"), os.path.join(klasor, "kapak.jpg")
    suzgec = ("[0:v:0]split[a][b];"
              "[a]scale=270:338:force_original_aspect_ratio=increase,crop=270:338,gblur=sigma=12,scale=1080:1350,eq=brightness=-0.06[z];"
              "[b]scale=1080:1350:force_original_aspect_ratio=decrease:flags=bicubic[v];"
              "[z][v]overlay=(W-w)/2:(H-h)/2,fps=30,setsar=1,format=yuv420p[o]")
    calistir(["-y", "-t", str(SURE_MAX), *girdi, "-filter_complex", suzgec, "-map", "[o]",
              *(["-map", "0:a:0", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2"] if sesli else []),
              "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-maxrate", "5M", "-bufsize", "10M",
              "-map_metadata", "-1", "-movflags", "+faststart", "-threads", "2", video], 240)
    sure = min(toplam, SURE_MAX) if m else SURE_MAX
    calistir(["-y", "-ss", f"{min(1.0, sure / 3):.2f}", "-i", video, "-frames:v", "1", "-q:v", "3", kapak], 30)
    return {"video": video, "kapak": kapak, "sure": round(sure), "kesildi": toplam > SURE_MAX + 0.5, "sesli": sesli}
