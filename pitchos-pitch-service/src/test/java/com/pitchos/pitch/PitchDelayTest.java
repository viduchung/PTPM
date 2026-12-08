package com.pitchos.pitch;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.hamcrest.Matchers.is;

/**
 * Kiểm thử tách biệt cơ chế mô phỏng Provider phản hồi chậm (chỉ bật trong môi trường test - KB4).
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:pitchos_pitch_delay_db;DB_CLOSE_DELAY=-1;MODE=MySQL;DATABASE_TO_LOWER=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "pitchos.test.delay.enabled=true",
        "pitchos.test.delay.ms=350"
})
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class PitchDelayTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("TC-INT-PITCH-DELAY-ON: Khi bật pitchos.test.delay.enabled=true (350ms) -> GET /api/v1/pitches/1 trễ >= 300ms")
    void testGetPitchById_WithTestDelayEnabled_AppliesConfiguredDelay() throws Exception {
        long start = System.currentTimeMillis();
        mockMvc.perform(get("/api/v1/pitches/1")
                        .header("X-Correlation-ID", "cid-delay-test-01"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Correlation-ID", "cid-delay-test-01"))
                .andExpect(jsonPath("$.id", is(1)));
        long elapsedMs = System.currentTimeMillis() - start;

        assertTrue(elapsedMs >= 300,
                "Khi bật test delay 350ms, thời gian phản hồi phải >= 300ms, thực tế: " + elapsedMs + "ms");
    }
}
