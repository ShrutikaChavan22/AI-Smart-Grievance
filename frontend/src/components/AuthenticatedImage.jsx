
import { useEffect, useState } from "react";

const API_URL = "http://localhost:5000";

function AuthenticatedImage({
    grievanceId,
    alt = "Grievance evidence",
    className,
    style,
    fullPhotoLinkClassName
}) {
    const [imageUrl, setImageUrl] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        let objectUrl = null;
        let isActive = true;

        const loadImage = async () => {
            try {
                const token = localStorage.getItem("token");

                if (!token) {
                    throw new Error("Authentication required");
                }

                const response = await fetch(
                    `${API_URL}/api/grievances/${grievanceId}/image`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                if (!response.ok) {
                    throw new Error("Unable to load image");
                }

                const blob = await response.blob();

                if (!isActive) return;

                objectUrl = URL.createObjectURL(blob);
                setImageUrl(objectUrl);

            } catch (err) {
                console.error("Image loading error:", err);

                if (isActive) {
                    setError(true);
                }
            } finally {
                if (isActive) {
                    setLoading(false);
                }
            }
        };

        loadImage();

        return () => {
            isActive = false;

            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [grievanceId]);

    if (loading) {
        return <span>Loading photo...</span>;
    }

    if (error || !imageUrl) {
        return <span>Photo unavailable</span>;
    }

    return (
        <div>
            <img
                src={imageUrl}
                alt={alt}
                className={className}
                style={style}
            />

            {fullPhotoLinkClassName && (
                <a
                    href={imageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={fullPhotoLinkClassName}
                >
                    View Full Photo
                </a>
            )}
        </div>
    );
}

export default AuthenticatedImage;
