package com.oorja.backend.storage;

import com.oorja.backend.dto.response.BookingAttachmentResponse;
import com.oorja.backend.entity.Booking;
import com.oorja.backend.entity.BookingAttachment;
import com.oorja.backend.entity.enums.BookingStatus;
import com.oorja.backend.entity.enums.SubjectType;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

/** Verifies Cloudflare R2 / S3 URL resolution (CDN prefix and private presigned URLs). */
class S3StorageProviderUrlTest {

    private S3StorageProvider provider(String publicUrlPrefix) {
        S3StorageProvider p = new S3StorageProvider(new UploadValidator());
        ReflectionTestUtils.setField(p, "bucket", "oorja-uploads");
        ReflectionTestUtils.setField(p, "region", "auto");
        ReflectionTestUtils.setField(p, "endpoint", "https://0123456789abcdef.r2.cloudflarestorage.com");
        ReflectionTestUtils.setField(p, "accessKey", "r2_access_key_test");
        ReflectionTestUtils.setField(p, "secretKey", "r2_secret_key_test");
        ReflectionTestUtils.setField(p, "pathStyle", true);
        ReflectionTestUtils.setField(p, "publicUrlPrefix", publicUrlPrefix);
        ReflectionTestUtils.setField(p, "presignMinutes", 60L);
        p.init();
        return p;
    }

    @Test
    void returnsPublicCdnUrlWhenPrefixIsConfigured() {
        S3StorageProvider p = provider("https://cdn.oorjaonmove.com/");
        try {
            assertThat(p.resolveUrl("bookings/2026/12/TKN-1/photo.jpg"))
                    .isEqualTo("https://cdn.oorjaonmove.com/bookings/2026/12/TKN-1/photo.jpg");
        } finally {
            p.close();
        }
    }

    @Test
    void generatesSignedCloudflareR2UrlWhenBucketIsPrivate() {
        S3StorageProvider p = provider("");
        try {
            String signed = p.resolveUrl("bookings/2026/12/TKN-1/photo.jpg");
            assertThat(signed)
                    .startsWith("https://0123456789abcdef.r2.cloudflarestorage.com/oorja-uploads/bookings/2026/12/TKN-1/photo.jpg")
                    .contains("X-Amz-Signature=")
                    .contains("X-Amz-Expires=3600");
        } finally {
            p.close();
        }
    }

    @Test
    void bookingAttachmentResponseIncludesResolvedFileUrl() {
        S3StorageProvider p = provider("https://pub-abc.r2.dev");
        try {
            Booking booking = Booking.builder().id(10L).status(BookingStatus.PENDING).build();
            BookingAttachment attachment = BookingAttachment.builder()
                    .id(42L)
                    .booking(booking)
                    .fileName("roof.jpg")
                    .contentType("image/jpeg")
                    .sizeBytes(2048L)
                    .storageKey("bookings/2026/12/TKN-10/roof.jpg")
                    .uploadedByType(SubjectType.CUSTOMER)
                    .uploadedBy(1L)
                    .build();

            BookingAttachmentResponse dto = BookingAttachmentResponse.from(attachment, p);
            assertThat(dto.getFileUrl()).isEqualTo("https://pub-abc.r2.dev/bookings/2026/12/TKN-10/roof.jpg");
            assertThat(dto.getUrl()).isEqualTo("/api/admin/bookings/attachments/42");
            assertThat(dto.getCustomerUrl()).isEqualTo("/api/customer/bookings/attachments/42");
        } finally {
            p.close();
        }
    }
}
