package ai.talab.ai;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.*;
import java.util.*;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.*;
import org.springframework.mock.web.MockMultipartFile;

class MediaTest {
  final AiProvider fake = mock(AiProvider.class);
  final Assistant service = spy(new Assistant(null, null, null, fake, null));

  @BeforeEach
  void setup() {
    doNothing().when(service).reserve();
    service.mb = 1;
    service.seconds = 1;
  }

  @Test
  void scanRequiresImageAndConsent() throws Exception {
    var bytes = new ByteArrayOutputStream();
    ImageIO.write(new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB), "png", bytes);
    var png = new MockMultipartFile("file", "list.png", "image/png", bytes.toByteArray());
    var wrong = new MockMultipartFile("file", "list.jpg", "image/jpeg", bytes.toByteArray());
    assertThrows(IllegalArgumentException.class, () -> service.scan(png, false));
    assertThrows(IllegalArgumentException.class, () -> service.scan(wrong, true));
    verifyNoInteractions(fake);
    var draft = Map.<String, Object>of("items", List.of(Map.of("en", "Rice")));
    when(fake.generate(anyString(), anyString(), anyMap(), eq("image/png"), any(byte[].class)))
        .thenReturn(draft);
    assertEquals(draft, service.scan(png, true));
  }

  @Test
  void canonicalAudioOnly() throws Exception {
    var raw = ByteBuffer.allocate(32044).order(ByteOrder.LITTLE_ENDIAN);
    raw.put("RIFF".getBytes())
        .putInt(32036)
        .put("WAVEfmt ".getBytes())
        .putInt(16)
        .putShort((short) 1)
        .putShort((short) 1)
        .putInt(16000)
        .putInt(32000)
        .putShort((short) 2)
        .putShort((short) 16)
        .put("data".getBytes())
        .putInt(32000);
    var wave = new MockMultipartFile("file", "note.wav", "audio/wav", raw.array());
    var answer = Map.<String, Object>of("text", "أبي بيبسي");
    when(fake.generate(anyString(), anyString(), anyMap(), eq("audio/wav"), any(byte[].class)))
        .thenReturn(answer);
    assertEquals(answer, service.audio(wave, true));
    service.seconds = 0;
    assertThrows(IllegalArgumentException.class, () -> service.audio(wave, true));
    service.seconds = 1;
    raw.putInt(24, 8000);
    assertThrows(IllegalArgumentException.class, () -> service.audio(wave, true));
    verify(fake, times(1))
        .generate(anyString(), anyString(), anyMap(), anyString(), any(byte[].class));
  }
}
