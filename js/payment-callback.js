
document.addEventListener("DOMContentLoaded", () => {
    const statusElement = document.getElementById("callbackStatus");
    const messageElement = document.getElementById("callbackMessage");
    const iconElement = document.getElementById("callbackIcon");
    const continueButton = document.getElementById("callbackButton");

    const params = new URLSearchParams(window.location.search);

    const reference =
        params.get("reference") || params.get("trxref");

    let currentButtonAction = null;
    let isVerifying = false;

    function showResult(title, message, icon, buttonText = "", action = null) {
        statusElement.textContent = title;
        messageElement.textContent = message;
        iconElement.textContent = icon;

        currentButtonAction = action;

        if (buttonText && action) {
            continueButton.hidden = false;
            continueButton.disabled = false;
            continueButton.textContent = buttonText;
        } else {
            continueButton.hidden = true;
            continueButton.disabled = false;
        }
    }

    continueButton.addEventListener("click", async () => {
        if (typeof currentButtonAction === "function") {
            await currentButtonAction();
        }
    });

    function showVerifiedPayment(data) {
        // Update the saved order preview.
        try {
            const orderPreview = JSON.parse(
                localStorage.getItem("fashionOrderPreview") || "null"
            );

            if (
                orderPreview &&
                orderPreview.reference === data.orderReference
            ) {
                orderPreview.paymentStatus = "paid";
                orderPreview.paymentVerified = true;
                orderPreview.paystackReference = reference;

                localStorage.setItem(
                    "fashionOrderPreview",
                    JSON.stringify(orderPreview)
                );
            }
        } catch (error) {
            console.error("Could not update saved order:", error);
        }

        showResult(
            "Payment Successful!",
            "Your payment has been verified successfully. Your order is now being processed.",
            "✓",
            "View Order Confirmation",
            () => {
                window.hueNavigate("order-confirmation.html");
            }
        );
    }

    function showManualReview() {
        showResult(
            "Payment Received — Order Under Review",
            "Your payment was successful, but we could not automatically confirm this order. Please contact the store for assistance. Do not make another payment or place another order for these items yet.",
            "⚠️",
            "Return to Store",
            () => {
                window.hueNavigate("index.html");
            }
        );
    }

    function showPendingPayment() {
        showResult(
            "Payment Still Processing",
            "Your payment has not been confirmed yet. Please wait and check again using this same payment reference. Do not make another payment.",
            "⏳",
            "Check Payment Again",
            verifyPayment
        );
    }

    function showUnsuccessfulPayment(paymentStatus) {
        let message =
            "We have not received confirmation of a successful payment. Your order may still be awaiting its payment expiry check. Please do not place another order until the current order has expired.";

        if (paymentStatus === "failed") {
            message =
                "The payment was not successful. Your order will remain subject to its 30-minute payment window. Once the order expires, you can return to checkout and place a new order using the same products.";
        } else if (paymentStatus === "abandoned") {
            message =
                "The payment was not completed. Your order will remain subject to its 30-minute payment window. Once the order expires, you can return to checkout and place a new order using the same products.";
        }

        showResult(
            "Payment Not Completed",
            message,
            "⚠️",
            "Return to Store",
            () => {
                window.hueNavigate("index.html");
            }
        );
    }

    function showVerificationError(message) {
        showResult(
            "Payment Verification Unavailable",
            message ||
                "We could not verify your payment right now. Please try checking again shortly. Do not make another payment.",
            "⚠️",
            "Check Payment Again",
            verifyPayment
        );
    }

    async function verifyPayment() {
        if (isVerifying) return;

        if (!reference) {
            showResult(
                "Payment Reference Missing",
                "We could not find your payment reference. Please return to the store and contact us before attempting another payment.",
                "⚠️",
                "Return to Store",
                () => {
                    window.hueNavigate("index.html");
                }
            );
            return;
        }

        if (!window.supabaseClient) {
            showVerificationError(
                "We could not connect to the store. Please check your internet connection and try again."
            );
            return;
        }

        isVerifying = true;

        continueButton.disabled = true;
        continueButton.textContent = "Checking...";

        statusElement.textContent = "Verifying Payment";
        messageElement.textContent =
            "Please wait while we securely verify your transaction. Do not close this page.";
        iconElement.textContent = "⏳";

        try {
            const { data, error } =
                await window.supabaseClient.functions.invoke(
                    "verify-payment",
                    {
                        body: { reference }
                    }
                );

            let result = data;

            // Supabase may return non-2xx function responses as an error.
            // Read the response body so we can handle manual-review,
            // pending and failed-payment responses correctly.
            if (error) {
                try {
                    if (error.context && typeof error.context.json === "function") {
                        result = await error.context.clone().json();
                    }
                } catch (parseError) {
                    console.error(
                        "Could not read verification response:",
                        parseError
                    );
                }

                if (!result) {
                    throw new Error(
                        error.message ||
                        "We could not verify your payment right now."
                    );
                }
            }

            if (result?.manualReviewRequired === true) {
                showManualReview();
                return;
            }

            if (
                result?.success === true &&
                result?.paymentStatus === "paid"
            ) {
                showVerifiedPayment(result);
                return;
            }

            if (result?.paymentStatus === "pending") {
                showPendingPayment();
                return;
            }

            if (
                result?.paymentStatus === "failed" ||
                result?.paymentStatus === "abandoned"
            ) {
                showUnsuccessfulPayment(result.paymentStatus);
                return;
            }

            if (result?.paymentStatus === "paid") {
                showManualReview();
                return;
            }

            showVerificationError(
                result?.error ||
                "Your payment has not been confirmed. Please check again shortly."
            );

        } catch (error) {
            console.error("Payment verification error:", error);

            showVerificationError(
                error.message ||
                "We could not verify your payment. Please try again shortly."
            );

        } finally {
            isVerifying = false;

            if (!continueButton.hidden) {
                continueButton.disabled = false;

                // Restore the correct button label after checking.
                if (currentButtonAction === verifyPayment) {
                    continueButton.textContent = "Check Payment Again";
                }
            }
            window.huePageReady?.();
        }
    }

    // Start verification automatically when Paystack redirects here.
    verifyPayment();
});
