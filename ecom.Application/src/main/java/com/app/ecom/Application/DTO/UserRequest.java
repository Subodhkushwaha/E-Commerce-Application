package com.app.ecom.Application.DTO;

import lombok.Data;

@Data
public class UserRequest {

    private String firstName;
    private String lastName;
    private String email;
    private String password;
    private String phone;
    private AddressDTO address;
}
