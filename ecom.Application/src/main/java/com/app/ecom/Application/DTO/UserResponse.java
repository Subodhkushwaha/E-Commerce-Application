package com.app.ecom.Application.DTO;

import com.app.ecom.Application.Enum.UserRole;
import lombok.Data;

@Data
public class UserResponse {
    private String id;
    private String firstName;
    private String lastName;
    private String email;
    private String number;
    private UserRole role;
    private AddressDTO address;
}
