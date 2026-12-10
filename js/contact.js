
document.addEventListener("DOMContentLoaded", () => {
    const contactForm = document.getElementById("contactForm");
    const messageElement = document.getElementById("contactFormMessage");
    const submitButton = contactForm?.querySelector(
        'button[type="submit"]'
    );

    if (!contactForm) return;

    contactForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const name = document.getElementById("contactName").value.trim();
        const email = document.getElementById("contactEmail").value.trim();
        const subject = document.getElementById("contactSubject").value;
        const message = document.getElementById("contactMessage").value.trim();

        if (!name || !email || !subject || !message) {
            showMessage("Please complete all fields.", "error");
            return;
        }

        if (!window.supabaseClient) {
            showMessage(
                "Connection error. Please try again later.",
                "error"
            );
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "SENDING...";
        showMessage("", "");

        try {
            const { data, error } =
                await window.supabaseClient.functions.invoke(
                    "send-contact-message",
                    {
                        body: {
                            name,
                            email,
                            subject,
                            message
                        }
                    }
                );

            if (error) throw error;

            showMessage(
                data?.message || "Your message has been sent successfully.",
                "success"
            );

            contactForm.reset();

        } catch (error) {
            console.error("Contact form error:", error);

            showMessage(
                "We couldn't send your message. Please try again shortly.",
                "error"
            );
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "SEND MESSAGE";
        }
    });

    function showMessage(message, type) {
        messageElement.textContent = message;
        messageElement.className = "contact-form-message";

        if (type) {
            messageElement.classList.add(type);
        }
    }
});
